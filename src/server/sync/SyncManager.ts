import { BaseObjectType } from "../../shared/entities";
import {
  ATTACHMENTS_FORMAT_VERSION,
  ATTACHMENTS_META_KEY,
  type IAttachmentData,
  type IAttachmentsPayload,
  checkAttachments,
  readAttachmentsPayload,
  sameAttachment,
} from "../../shared/sync/attachments";
import {
  type ISyncSupportEntry,
  type SyncEntityKind,
  type SyncFeature,
  type SyncPlatform,
  getSyncSupport,
  warnSyncUnsupported,
} from "../../shared/sync/support";
import {
  type AttachmentParent,
  type IAttachmentsSync,
  type INativeAttachments,
  type ISyncManager,
  type SyncResult,
} from "./ISyncManager";

function kindOf(entity: AttachmentParent): SyncEntityKind {
  switch (entity.type) {
    case BaseObjectType.Player:
      return "player";
    case BaseObjectType.Vehicle:
      return "vehicle";
    default:
      return "ped";
  }
}

function sameList(a: readonly IAttachmentData[], b: readonly IAttachmentData[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (!left || !right || !sameAttachment(left, right)) return false;
  }
  return true;
}

/** A second drop within this time sends the entity to the client applier instead of showing it natively again. */
const REDROP_WINDOW_MS = 10000;

class AttachmentsSync implements IAttachmentsSync {
  private readonly _warnedFallback = new Set<string>();

  private readonly _droppedAt = new Map<string, number>();

  public constructor(
    private readonly _platform: SyncPlatform,
    private readonly _native: INativeAttachments | null,
  ) {
    _native?.onDropped((entity, list) => this._showDropped(entity, list));
  }

  public setFor(entity: AttachmentParent, list: readonly IAttachmentData[]): SyncResult {
    const kind = kindOf(entity);
    const entry = getSyncSupport("attachments", this._platform, kind);
    if (entry.mode === "none") {
      warnSyncUnsupported("server", "attachments", this._platform, kind);
      return { ok: false, mode: entry.mode, reason: entry.reason };
    }
    const checked = checkAttachments(list);
    if (!checked.ok) {
      console.warn(
        `[rock-mod:server] attachments of ${kind} ${entity.id} rejected (${list.length} items): ${checked.reason}`,
      );
      return { ok: false, mode: entry.mode, reason: checked.reason };
    }
    if (kind === "vehicle") {
      const withId = checked.items.find((item) => typeof item.bone === "number");
      if (withId) {
        const reason = `item "${withId.key}" has a bone id; vehicles take bone names`;
        console.warn(`[rock-mod:server] attachments of vehicle ${entity.id} rejected: ${reason}`);
        return { ok: false, mode: entry.mode, reason };
      }
    }
    if (sameList(this.getFor(entity), checked.items)) return { ok: true, mode: this._currentMode(entity, entry) };

    if (entry.mode === "native" && this._native?.supports(kind)) {
      const applied = this._native.apply(entity, checked.items);
      if (applied.ok) {
        this._setMeta(entity, []);
        return { ok: true, mode: "native" };
      }
      this._warnFallback(kind, entity.id, applied.reason);
    }
    this._native?.clear(entity);
    this._setMeta(entity, checked.items);
    return { ok: true, mode: "fallback" };
  }

  public getFor(entity: AttachmentParent): readonly IAttachmentData[] {
    const shown = this._native?.get(entity);
    if (shown) return shown;
    const read = readAttachmentsPayload(entity.getNetData(ATTACHMENTS_META_KEY));
    return read.ok ? read.items : [];
  }

  private _showDropped(entity: AttachmentParent, list: readonly IAttachmentData[]): void {
    const kind = kindOf(entity);
    const key = `${kind}:${entity.id}`;
    const now = Date.now();
    const last = this._droppedAt.get(key);
    this._droppedAt.set(key, now);
    if (last === undefined || now - last > REDROP_WINDOW_MS) {
      const applied = this._native?.apply(entity, list);
      if (applied?.ok) return;
      if (applied) this._warnFallback(kind, entity.id, applied.reason);
    } else {
      this._warnFallback(kind, entity.id, "server objects dropped off twice in a row");
    }
    this._native?.clear(entity);
    this._setMeta(entity, list);
  }

  private _currentMode(entity: AttachmentParent, entry: ISyncSupportEntry): SyncResult["mode"] {
    if (entry.mode !== "native") return entry.mode;
    return this._native?.get(entity) ? "native" : "fallback";
  }

  private _setMeta(entity: AttachmentParent, items: readonly IAttachmentData[]): void {
    const payload: IAttachmentsPayload | null = items.length === 0 ? null : { v: ATTACHMENTS_FORMAT_VERSION, items };
    const current = entity.getNetData(ATTACHMENTS_META_KEY);
    if (payload === null && (current === null || current === undefined)) return;
    entity.setNetData(ATTACHMENTS_META_KEY, payload);
  }

  private _warnFallback(kind: SyncEntityKind, id: number, reason: string): void {
    const key = `${kind}:${reason}`;
    if (this._warnedFallback.has(key)) return;
    this._warnedFallback.add(key);
    console.warn(`[rock-mod:server] attachments of ${kind} ${id} shown by the client applier: ${reason}`);
  }
}

export class SyncManager implements ISyncManager {
  public readonly attachments: IAttachmentsSync;

  public constructor(
    public readonly platform: SyncPlatform,
    nativeAttachments: INativeAttachments | null = null,
  ) {
    this.attachments = new AttachmentsSync(platform, nativeAttachments);
  }

  public support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry {
    return getSyncSupport(feature, this.platform, kind);
  }
}
