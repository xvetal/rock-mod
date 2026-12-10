import { type IPlayer } from "../entities";
import { type IAttachmentData } from "../../shared/sync/attachments";
import {
  type ISyncSupportEntry,
  type SyncEntityKind,
  type SyncFeature,
  type SyncMode,
  type SyncPlatform,
} from "../../shared/sync/support";

export type SyncResult = { ok: true; mode: SyncMode } | { ok: false; mode: SyncMode; reason: string };

export interface IAttachmentsSync {
  /**
   * Replaces the whole list of objects on the player; an equal list is not sent again.
   * Where the platform does not show attachments the call warns once and returns `ok: false`.
   */
  setForPlayer(player: IPlayer, list: readonly IAttachmentData[]): SyncResult;
  /** The list last accepted for the player. */
  getForPlayer(player: IPlayer): readonly IAttachmentData[];
}

export interface ISyncManager {
  readonly platform: SyncPlatform;
  support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry;
  readonly attachments: IAttachmentsSync;
}
