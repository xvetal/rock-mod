import { type IPed, type IPlayer, type IVehicle } from "../entities";
import { type IAttachmentData } from "../../shared/sync/attachments";
import {
  type ISyncSupportEntry,
  type SyncEntityKind,
  type SyncFeature,
  type SyncMode,
  type SyncPlatform,
} from "../../shared/sync/support";

export type SyncResult = { ok: true; mode: SyncMode } | { ok: false; mode: SyncMode; reason: string };

/** Entities that carry attached objects. */
export type AttachmentParent = IPlayer | IPed | IVehicle;

export interface IAttachmentsSync {
  /**
   * Replaces the whole list of objects on the entity; an equal list is not sent again.
   * Vehicles take bone names only. Where the platform does not show attachments the call warns once and returns `ok: false`.
   */
  setFor(entity: AttachmentParent, list: readonly IAttachmentData[]): SyncResult;
  /** The list last accepted for the entity. */
  getFor(entity: AttachmentParent): readonly IAttachmentData[];
}

/** Platform objects for attachments where the server can attach them itself. */
export interface INativeAttachments {
  /** Whether the running server can attach objects to this kind of entity. */
  supports(kind: SyncEntityKind): boolean;
  /** Shows the list with server objects; on failure nothing stays shown and the reason is returned. */
  apply(entity: AttachmentParent, list: readonly IAttachmentData[]): { ok: true } | { ok: false; reason: string };
  /** Destroys the entity's objects; `false` when it had none. */
  clear(entity: AttachmentParent): boolean;
  /** The list shown with server objects, or `null` when the entity has none. */
  get(entity: AttachmentParent): readonly IAttachmentData[] | null;
  /** Called when the platform drops the objects of an entity that still exists; the list is to be shown again. */
  onDropped(handler: (entity: AttachmentParent, list: readonly IAttachmentData[]) => void): void;
}

export interface ISyncManager {
  readonly platform: SyncPlatform;
  support(feature: SyncFeature, kind: SyncEntityKind): ISyncSupportEntry;
  readonly attachments: IAttachmentsSync;
}
