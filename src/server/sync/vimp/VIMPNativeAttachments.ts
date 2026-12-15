import type {
  AttachTarget,
  EntityDetachReason,
  GameObject as VimpGameObject,
  Player as VimpPlayer,
  Vehicle as VimpVehicle,
} from "@vimp-mp/types/server";
import { BaseObjectType } from "../../../shared/entities";
import {
  ATTACHMENT_OBJECT_META_KEY,
  type IAttachmentData,
  type IAttachmentObjectTag,
  sameAttachment,
  singleBone,
} from "../../../shared/sync/attachments";
import { type SyncEntityKind } from "../../../shared/sync/support";
import { type AttachmentParent, type INativeAttachments } from "../ISyncManager";

interface IShownItem {
  readonly data: IAttachmentData;
  readonly object: VimpGameObject;
}

interface IShownEntity {
  readonly entity: AttachmentParent;
  readonly items: Map<string, IShownItem>;
  readonly list: readonly IAttachmentData[];
}

class AttachRefusal extends Error {}

function entityKey(entity: AttachmentParent): string {
  return `${entity.type}:${entity.id}`;
}

/** Server objects on `attachTo`; an object that drops off (parent gone, player left) is destroyed, not left in the world. */
export class VIMPNativeAttachments implements INativeAttachments {
  private readonly _shown = new Map<string, IShownEntity>();

  /** Object id → key of the entity that carries it. */
  private readonly _owners = new Map<number, string>();

  private _listening = false;

  private _onDropped: ((entity: AttachmentParent, list: readonly IAttachmentData[]) => void) | null = null;

  public onDropped(handler: (entity: AttachmentParent, list: readonly IAttachmentData[]) => void): void {
    this._onDropped = handler;
  }

  public supports(kind: SyncEntityKind): boolean {
    return (kind === "vehicle" || kind === "player") && vimp.supportsEntityAttach === true;
  }

  public apply(
    entity: AttachmentParent,
    list: readonly IAttachmentData[],
  ): { ok: true } | { ok: false; reason: string } {
    this._listen();
    const parent = this._target(entity);
    if (!parent) return { ok: false, reason: "the entity is gone" };
    const key = entityKey(entity);
    const current = this._shown.get(key);
    const next = new Map<string, IShownItem>();
    const created: IShownItem[] = [];
    try {
      for (const data of list) {
        const kept = current?.items.get(data.key);
        if (kept && kept.object.isExists && sameAttachment(kept.data, data)) {
          next.set(data.key, kept);
          continue;
        }
        const item = this._create(entity, parent, data);
        created.push(item);
        next.set(data.key, item);
      }
    } catch (error) {
      for (const item of created) this._destroy(item);
      this.clear(entity);
      const reason = error instanceof AttachRefusal ? error.message : `object creation failed: ${String(error)}`;
      return { ok: false, reason };
    }
    if (current) {
      for (const [itemKey, item] of current.items) if (next.get(itemKey) !== item) this._destroy(item);
    }
    if (next.size === 0) this._shown.delete(key);
    else this._shown.set(key, { entity, items: next, list: [...list] });
    return { ok: true };
  }

  public clear(entity: AttachmentParent): boolean {
    const key = entityKey(entity);
    const shown = this._shown.get(key);
    if (!shown) return false;
    this._shown.delete(key);
    for (const item of shown.items.values()) this._destroy(item);
    return true;
  }

  public get(entity: AttachmentParent): readonly IAttachmentData[] | null {
    return this._shown.get(entityKey(entity))?.list ?? null;
  }

  private _create(entity: AttachmentParent, parent: VimpPlayer | VimpVehicle, data: IAttachmentData): IShownItem {
    const bone = singleBone(data.bone);
    if (bone === null)
      throw new AttachRefusal(`item "${data.key}" lists several bone names, only the client can pick one`);
    const at = parent.position;
    if (!at) throw new AttachRefusal(`no position for the parent of item "${data.key}"`);
    const object = vimp.objects.create(vimp.hash(data.model), at.x, at.y, at.z, 0, 0, 0, {
      dimension: parent.dimension,
    });
    if (!object) throw new AttachRefusal(`no server object for item "${data.key}" (object pool full?)`);
    const item: IShownItem = { data, object };
    this._owners.set(object.id, entityKey(entity));
    // The client finds the object of an item by this tag (sync.attachments.getObject).
    const tag: IAttachmentObjectTag = { t: entity.type, p: entity.id, k: data.key };
    object.setStreamSyncedMeta(ATTACHMENT_OBJECT_META_KEY, tag);
    const offset = { x: data.offset.x, y: data.offset.y, z: data.offset.z };
    const rotation = { x: data.rotation.x, y: data.rotation.y, z: data.rotation.z };
    if (!object.attachTo(parent, bone, offset, rotation, { collision: false, fixedRotation: true })) {
      this._destroy(item);
      throw new AttachRefusal(`attachTo refused item "${data.key}" on bone ${String(bone)} (reason in the server log)`);
    }
    return item;
  }

  private _target(entity: AttachmentParent): VimpPlayer | VimpVehicle | null {
    if (entity.type === BaseObjectType.Player) {
      if (!entity.isExists) return null;
      return vimp.players.getById(entity.id);
    }
    if (entity.type !== BaseObjectType.Vehicle) return null;
    const vehicle = vimp.vehicles.getById(entity.id);
    return vehicle && vehicle.isExists ? vehicle : null;
  }

  private _destroy(item: IShownItem): void {
    this._owners.delete(item.object.id);
    try {
      if (item.object.isExists) item.object.destroy();
    } catch (error) {
      console.warn(`[rock-mod:server] attachment ${item.data.key} could not be destroyed: ${String(error)}`);
    }
  }

  /** Players and peds detach through the same event; only our own objects are matched, by reference. */
  private _onDetached(child: AttachTarget, reason: EntityDetachReason): void {
    const key = this._owners.get(child.id);
    if (key === undefined) return;
    const shown = this._shown.get(key);
    const item = shown ? [...shown.items.values()].find((candidate) => candidate.object === child) : undefined;
    if (!shown || !item) return;
    if (reason !== "parentDestroyed") {
      console.warn(`[rock-mod:server] attachment ${item.data.key} of ${key} dropped off (${reason}); shown again`);
    }
    // The parent is gone or the object is loose: drop the whole entity so a new list starts clean.
    this._shown.delete(key);
    for (const other of shown.items.values()) this._destroy(other);
    const handler = this._onDropped;
    if (reason === "parentDestroyed" || !handler) return;
    // The parent is still there: hand the list back after this event so the items do not vanish until the next change.
    setImmediate(() => {
      if (shown.entity.isExists && !this._shown.has(key)) handler(shown.entity, shown.list);
    });
  }

  private _listen(): void {
    if (this._listening) return;
    this._listening = true;
    vimp.on("entityDetached", (child, _parent, reason) => this._onDetached(child, reason));
    vimp.on("vehicleDestroyed", (vehicle: { id: number }) => {
      const key = `${BaseObjectType.Vehicle}:${vehicle.id}`;
      const shown = this._shown.get(key);
      if (!shown) return;
      this._shown.delete(key);
      for (const item of shown.items.values()) this._destroy(item);
    });
  }
}
