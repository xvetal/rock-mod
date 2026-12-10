import { BaseObjectType } from "@shared/entities";
import { Vector3D } from "@shared/common/utils";
import {
  ATTACHMENTS_META_KEY,
  type IAttachmentData,
  readAttachmentsPayload,
  sameAttachment,
} from "@shared/sync/attachments";
import { type IBaseObject, type IObject, type IObjectsManager, type IPlayer, type IPlayersManager } from "../entities";
import { type INetManager } from "../net/common/INetManager";
import { ClientInternalEventName } from "../net/common/events/types";
import { type IStreamingManager } from "../game/common/streaming/IStreamingManager";

/** Frames an object keeps trying to attach before giving up, e.g. when the bone does not exist. */
const ATTACH_MAX_ATTEMPTS = 300;

/** Frames between checks that attached objects still follow their player (dimension, ped re-creation). */
const CHECK_INTERVAL_FRAMES = 30;

interface IAttachedObject {
  readonly data: IAttachmentData;
  readonly object: IObject;
  readonly parentHandle: number;
  readonly dimension: number;
  attempts: number;
}

interface IPlayerObjects {
  player: IPlayer;
  readonly objects: Map<string, IAttachedObject>;
}

/** Shows the attachments fallback: one client-created object per item, attached to the player's bone. */
export class AttachmentsApplier {
  private readonly _players = new Map<number, IPlayerObjects>();

  private readonly _pending = new Map<IAttachedObject, IPlayerObjects>();

  private readonly _warned = new Set<string>();

  private _frame = 0;

  public constructor(
    private readonly _net: INetManager,
    private readonly _playersManager: IPlayersManager,
    private readonly _objects: IObjectsManager,
    private readonly _streaming: IStreamingManager,
  ) {}

  public register(): void {
    this._net.dataHandler.addDataHandler(ATTACHMENTS_META_KEY, (entity, value) => {
      const player = this._asPlayer(entity);
      if (player) this._sync(player, value);
    });
    this._net.events.onInternal({
      [ClientInternalEventName.EntityStreamIn]: (entity: IBaseObject): void => {
        const player = this._asPlayer(entity);
        if (player) this._sync(player, player.getVariable(ATTACHMENTS_META_KEY));
      },
      [ClientInternalEventName.EntityStreamOut]: (entity: IBaseObject): void => {
        const player = this._asPlayer(entity);
        if (player) this._clear(player.id);
      },
      [ClientInternalEventName.PlayerDisconnected]: (player: IPlayer): void => {
        this._clear(player.id);
      },
      [ClientInternalEventName.PlayerReady]: (localPlayer: IPlayer): void => {
        this._sync(localPlayer, localPlayer.getVariable(ATTACHMENTS_META_KEY));
      },
      [ClientInternalEventName.Render]: (): void => {
        this._onRender();
      },
    });
    for (const player of this._playersManager.iterator.all()) {
      this._sync(player, player.getVariable(ATTACHMENTS_META_KEY));
    }
  }

  /** The object shown for the player's item `key`, while it exists. */
  public getObject(player: IPlayer, key: string): IObject | null {
    const attached = this._players.get(player.id)?.objects.get(key);
    return attached && attached.object.isExists ? attached.object : null;
  }

  private _asPlayer(entity: IBaseObject): IPlayer | null {
    return entity.type === BaseObjectType.Player ? (entity as IPlayer) : null;
  }

  private _sync(player: IPlayer, value: unknown): void {
    const read = readAttachmentsPayload(value);
    if (!read.ok) {
      this._warnOnce(`payload:${read.reason}`, `attachments of player ${player.id} ignored: ${read.reason}`);
      return;
    }
    if (!player.isExists || !player.handle || read.items.length === 0) {
      this._clear(player.id);
      return;
    }

    let entry = this._players.get(player.id);
    if (!entry) {
      entry = { player, objects: new Map() };
      this._players.set(player.id, entry);
    }
    entry.player = player;

    const wanted = new Map(read.items.map((item) => [item.key, item]));
    for (const [key, attached] of entry.objects) {
      const next = wanted.get(key);
      if (next && sameAttachment(next, attached.data)) continue;
      this._destroy(attached);
      entry.objects.delete(key);
    }
    for (const item of read.items) {
      if (!entry.objects.has(item.key)) this._create(entry, item);
    }
  }

  private _create(entry: IPlayerObjects, data: IAttachmentData): void {
    const model = this._resolveModel(data);
    if (model === null) return;
    const player = entry.player;
    let object: IObject;
    try {
      object = this._objects.create({
        model,
        position: player.position,
        rotation: new Vector3D(data.rotation.x, data.rotation.y, data.rotation.z),
        dimension: player.dimension,
        alpha: 255,
      });
    } catch (error) {
      this._warnOnce(`create:${model}`, `attachment model ${model} could not be created: ${String(error)}`);
      return;
    }
    const attached: IAttachedObject = {
      data,
      object,
      parentHandle: player.handle,
      dimension: player.dimension,
      attempts: 0,
    };
    entry.objects.set(data.key, attached);
    this._pending.set(attached, entry);
    this._tryAttach(attached, entry);
  }

  private _resolveModel(data: IAttachmentData): string | null {
    if (this._streaming.isModelInCdimage(data.model)) return data.model;
    if (data.fallbackModel !== undefined && this._streaming.isModelInCdimage(data.fallbackModel)) {
      return data.fallbackModel;
    }
    this._warnOnce(
      `model:${data.model}`,
      `attachment model ${data.model} is not in the game, item ${data.key} skipped`,
    );
    return null;
  }

  private _tryAttach(attached: IAttachedObject, entry: IPlayerObjects): void {
    const { object, data } = attached;
    if (!object.isExists || !entry.player.isExists) {
      this._pending.delete(attached);
      return;
    }
    attached.attempts += 1;
    if (attached.attempts > ATTACH_MAX_ATTEMPTS) {
      this._pending.delete(attached);
      this._warnOnce(
        `attach:${data.model}:${data.bone}`,
        `attachment ${data.model} did not attach to bone ${data.bone}`,
      );
      return;
    }
    object.attachTo(
      attached.parentHandle,
      entry.player.getBoneIndex(data.bone),
      data.offset.x,
      data.offset.y,
      data.offset.z,
      data.rotation.x,
      data.rotation.y,
      data.rotation.z,
      false,
      false,
      false,
      2,
      true,
    );
    if (object.isAttachedTo(attached.parentHandle)) this._pending.delete(attached);
  }

  private _onRender(): void {
    if (this._pending.size > 0) {
      for (const [attached, entry] of [...this._pending]) this._tryAttach(attached, entry);
    }
    this._frame += 1;
    if (this._frame < CHECK_INTERVAL_FRAMES) return;
    this._frame = 0;
    if (this._players.size > 0) this._check();
  }

  /** The game drops an attached object with its parent's ped or dimension; such objects are created again. */
  private _check(): void {
    for (const [playerId, entry] of [...this._players]) {
      const player = entry.player;
      if (!player.isExists || !player.handle) {
        this._clear(playerId);
        continue;
      }
      for (const [key, attached] of [...entry.objects]) {
        const moved =
          !attached.object.isExists ||
          attached.dimension !== player.dimension ||
          attached.parentHandle !== player.handle;
        if (!moved) continue;
        this._destroy(attached);
        entry.objects.delete(key);
        this._create(entry, attached.data);
      }
    }
  }

  private _clear(playerId: number): void {
    const entry = this._players.get(playerId);
    if (!entry) return;
    for (const attached of entry.objects.values()) this._destroy(attached);
    this._players.delete(playerId);
  }

  private _destroy(attached: IAttachedObject): void {
    this._pending.delete(attached);
    if (!attached.object.isExists) return;
    try {
      this._objects.deleteById(attached.object.id);
    } catch (error) {
      this._warnOnce(
        `delete:${attached.data.model}`,
        `attachment ${attached.data.model} could not be deleted: ${String(error)}`,
      );
    }
  }

  private _warnOnce(key: string, message: string): void {
    if (this._warned.has(key)) return;
    this._warned.add(key);
    console.warn(`[rock-mod:client] ${message}`);
  }
}
