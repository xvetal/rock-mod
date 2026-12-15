/** Net data key of the attachments fallback: one value per entity with the whole list. */
export const ATTACHMENTS_META_KEY = "rockMod:attachments";

/** Bumped on any change of `IAttachmentsPayload`; a client ignores other versions with a warning. */
export const ATTACHMENTS_FORMAT_VERSION = 2;

export const ATTACHMENTS_MAX_ITEMS = 16;

/** Stream meta of a server object shown for an attachment: the parent's type and id and the item key. */
export const ATTACHMENT_OBJECT_META_KEY = "rockMod:attachmentOf";

export interface IAttachmentObjectTag {
  readonly t: string;
  readonly p: number;
  readonly k: string;
}

export function readAttachmentObjectTag(value: unknown): IAttachmentObjectTag | null {
  if (value === null || typeof value !== "object") return null;
  const { t, p, k } = value as Record<string, unknown>;
  if (typeof t !== "string" || typeof p !== "number" || typeof k !== "string") return null;
  return { t, p, k };
}

const MAX_STRING_LENGTH = 64;

/** Bone names one item may list. */
export const ATTACHMENT_MAX_BONE_NAMES = 8;

export interface IAttachmentVector {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * A ped bone id (players and peds), a bone name, or bone names of which the first one the parent's model has is used.
 * A name missing on the model falls back to the root.
 */
export type AttachmentBone = number | string | readonly string[];

/** One object on an entity, in platform terms: a model on a bone with an offset and rotation in degrees. */
export interface IAttachmentData {
  /** Unique within the entity; the same key with other data replaces the object. */
  readonly key: string;
  readonly model: string;
  readonly bone: AttachmentBone;
  readonly offset: IAttachmentVector;
  readonly rotation: IAttachmentVector;
  /** Shown instead of `model` where the client has no such model. */
  readonly fallbackModel?: string;
}

export interface IAttachmentsPayload {
  readonly v: number;
  readonly items: readonly IAttachmentData[];
}

export type AttachmentsCheck = { ok: true; items: IAttachmentData[] } | { ok: false; reason: string };

function isShortString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_STRING_LENGTH;
}

function readBone(value: unknown): AttachmentBone | null {
  if (typeof value === "number") return Number.isInteger(value) && value >= 0 ? value : null;
  if (isShortString(value)) return value;
  if (!Array.isArray(value) || value.length === 0 || value.length > ATTACHMENT_MAX_BONE_NAMES) return null;
  const names: string[] = [];
  for (const name of value as unknown[]) {
    if (!isShortString(name)) return null;
    names.push(name);
  }
  return names;
}

/** The bone as one name or id when the item has a single choice; `null` for several names. */
export function singleBone(bone: AttachmentBone): number | string | null {
  if (typeof bone === "number" || typeof bone === "string") return bone;
  return bone.length === 1 ? (bone[0] ?? null) : null;
}

function sameBone(a: AttachmentBone, b: AttachmentBone): boolean {
  if (typeof a === "number" || typeof a === "string" || typeof b === "number" || typeof b === "string") {
    return a === b;
  }
  return a.length === b.length && a.every((name, index) => name === b[index]);
}

function readVector(value: unknown): IAttachmentVector | null {
  if (value === null || typeof value !== "object") return null;
  const { x, y, z } = value as Record<string, unknown>;
  if (typeof x !== "number" || typeof y !== "number" || typeof z !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  return { x, y, z };
}

/** Checks the list and copies it into plain data; the first broken item rejects the whole list with the reason. */
export function checkAttachments(list: unknown): AttachmentsCheck {
  if (!Array.isArray(list)) return { ok: false, reason: "the list is not an array" };
  if (list.length > ATTACHMENTS_MAX_ITEMS) {
    return { ok: false, reason: `${list.length} items, at most ${ATTACHMENTS_MAX_ITEMS}` };
  }
  const items: IAttachmentData[] = [];
  const keys = new Set<string>();
  for (const raw of list as unknown[]) {
    if (raw === null || typeof raw !== "object") return { ok: false, reason: "an item is not an object" };
    const item = raw as Record<string, unknown>;
    const key = item["key"];
    if (!isShortString(key)) return { ok: false, reason: "an item has no key" };
    if (keys.has(key)) return { ok: false, reason: `key "${key}" repeats` };
    keys.add(key);
    const model = item["model"];
    if (!isShortString(model)) return { ok: false, reason: `item "${key}" has no model` };
    const bone = readBone(item["bone"]);
    if (bone === null) return { ok: false, reason: `item "${key}" has a bad bone` };
    const offset = readVector(item["offset"]);
    const rotation = readVector(item["rotation"]);
    if (!offset || !rotation) return { ok: false, reason: `item "${key}" has a bad offset or rotation` };
    const fallbackModel = item["fallbackModel"];
    if (fallbackModel !== undefined && !isShortString(fallbackModel)) {
      return { ok: false, reason: `item "${key}" has a bad fallback model` };
    }
    items.push(
      fallbackModel === undefined
        ? { key, model, bone, offset, rotation }
        : { key, model, bone, offset, rotation, fallbackModel },
    );
  }
  return { ok: true, items };
}

export type AttachmentsRead = { ok: true; items: IAttachmentData[] } | { ok: false; reason: string };

/** Reads the net data value; a missing value is an empty list. */
export function readAttachmentsPayload(value: unknown): AttachmentsRead {
  if (value === null || value === undefined) return { ok: true, items: [] };
  if (typeof value !== "object") return { ok: false, reason: "the value is not an object" };
  const payload = value as Record<string, unknown>;
  if (payload["v"] !== ATTACHMENTS_FORMAT_VERSION) {
    return { ok: false, reason: `format version ${String(payload["v"])}, expected ${ATTACHMENTS_FORMAT_VERSION}` };
  }
  return checkAttachments(payload["items"]);
}

export function sameAttachment(a: IAttachmentData, b: IAttachmentData): boolean {
  return (
    a.key === b.key &&
    a.model === b.model &&
    sameBone(a.bone, b.bone) &&
    a.fallbackModel === b.fallbackModel &&
    a.offset.x === b.offset.x &&
    a.offset.y === b.offset.y &&
    a.offset.z === b.offset.z &&
    a.rotation.x === b.rotation.x &&
    a.rotation.y === b.rotation.y &&
    a.rotation.z === b.rotation.z
  );
}
