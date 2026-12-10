import { type IPlayer } from "../entities";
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
import { type IAttachmentsSync, type ISyncManager, type SyncResult } from "./ISyncManager";

class AttachmentsSync implements IAttachmentsSync {
  public constructor(private readonly _platform: SyncPlatform) {}

  public setForPlayer(player: IPlayer, list: readonly IAttachmentData[]): SyncResult {
    const entry = getSyncSupport("attachments", this._platform, "player");
    if (entry.mode === "none") {
      warnSyncUnsupported("server", "attachments", this._platform, "player");
      return { ok: false, mode: entry.mode, reason: entry.reason };
    }
    const checked = checkAttachments(list);
    if (!checked.ok) {
      console.warn(`[rock-mod:server] attachments of player ${player.id} rejected: ${checked.reason}`);
      return { ok: false, mode: entry.mode, reason: checked.reason };
    }
    const current = this.getForPlayer(player);
    if (this._sameList(current, checked.items)) return { ok: true, mode: entry.mode };
    const payload: IAttachmentsPayload | null =
      checked.items.length === 0 ? null : { v: ATTACHMENTS_FORMAT_VERSION, items: checked.items };
    player.setNetData(ATTACHMENTS_META_KEY, payload);
    return { ok: true, mode: entry.mode };
  }

  public getForPlayer(player: IPlayer): readonly IAttachmentData[] {
    const read = readAttachmentsPayload(player.getNetData(ATTACHMENTS_META_KEY));
    return read.ok ? read.items : [];
  }

  private _sameList(a: readonly IAttachmentData[], b: readonly IAttachmentData[]): boolean {
    if (a.length !== b.length) return false;
    for (let index = 0; index < a.length; index += 1) {
      const left = a[index];
      const right = b[index];
      if (!left || !right || !sameAttachment(left, right)) return false;
    }
    return true;
  }
}

export class SyncManager implements ISyncManager {
  public readonly attachments: IAttachmentsSync;

  public constructor(public readonly platform: SyncPlatform) {
    this.attachments = new AttachmentsSync(platform);
  }

  public support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry {
    return getSyncSupport(feature, this.platform, kind);
  }
}
