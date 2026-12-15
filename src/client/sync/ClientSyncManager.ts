import {
  type ISyncSupportEntry,
  type SyncEntityKind,
  type SyncFeature,
  type SyncPlatform,
  getSyncSupport,
} from "@shared/sync/support";
import { type IObject } from "../entities";
import { type AttachmentsApplier, type AttachmentsParent } from "./AttachmentsApplier";
import { type NativeAttachmentObjects } from "./NativeAttachmentObjects";

export interface IClientAttachmentsSync {
  /**
   * The object shown for attachment `key` of the player or vehicle: the client applier's or the server's
   * attached object; `null` while it is not streamed in.
   */
  getObject(parent: AttachmentsParent, key: string): IObject | null;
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
    native: NativeAttachmentObjects | null = null,
  ) {
    this.attachments = {
      getObject: (parent, key): IObject | null =>
        applier?.getObject(parent, key) ?? native?.getObject(parent, key) ?? null,
    };
  }

  public support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry {
    return getSyncSupport(feature, this.platform, kind);
  }
}
