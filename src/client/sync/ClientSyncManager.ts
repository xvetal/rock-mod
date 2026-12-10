import {
  type ISyncSupportEntry,
  type SyncEntityKind,
  type SyncFeature,
  type SyncPlatform,
  getSyncSupport,
} from "@shared/sync/support";
import { type IObject, type IPlayer } from "../entities";
import { type AttachmentsApplier } from "./AttachmentsApplier";

export interface IClientAttachmentsSync {
  /** The object shown for the player's attachment `key`; `null` while it is not shown or rock-mod does not apply them. */
  getObject(player: IPlayer, key: string): IObject | null;
}

export interface IClientSyncManager {
  readonly platform: SyncPlatform;
  support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry;
  readonly attachments: IClientAttachmentsSync;
}

export class ClientSyncManager implements IClientSyncManager {
  public readonly attachments: IClientAttachmentsSync;

  public constructor(
    public readonly platform: SyncPlatform,
    applier: AttachmentsApplier | null,
  ) {
    this.attachments = {
      getObject: (player, key): IObject | null => (applier ? applier.getObject(player, key) : null),
    };
  }

  public support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry {
    return getSyncSupport(feature, this.platform, kind);
  }
}
