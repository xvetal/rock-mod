/** Synced scenario name of a player where the platform cannot start scenarios on the server; missing = none. */
export const PLAYER_SCENARIO_META = "rockMod:scenario";

/** Alpha clamped to 0-255; non-finite values read as opaque. */
export function toEntityAlpha(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 255;
  return Math.min(255, Math.max(0, Math.round(value)));
}

/** Synced movement and strafe clip sets of a player where the platform has none on the server; missing = game default. */
export const PLAYER_CLIPSET_META = "rockMod:clipset";

export interface IPlayerClipsetMeta {
  readonly move: string | null;
  readonly strafe: string | null;
}

const CLIPSET_NAME = /^[\x21-\x7e]{1,64}$/;

/** Clip set names are 1-64 printable ASCII bytes, as on VIMP. */
export function isClipsetName(value: unknown): value is string {
  return typeof value === "string" && CLIPSET_NAME.test(value);
}

export function readPlayerClipset(value: unknown): IPlayerClipsetMeta {
  const meta = value !== null && typeof value === "object" ? (value as Partial<IPlayerClipsetMeta>) : {};
  return {
    move: isClipsetName(meta.move) ? meta.move : null,
    strafe: isClipsetName(meta.strafe) ? meta.strafe : null,
  };
}

/** Synced parent of a player hung on another player's bone where the platform cannot attach players; missing = free. */
export const PLAYER_ATTACH_META = "rockMod:attachedTo";

export interface IPlayerAttachMeta {
  /** Remote id of the parent player. */
  readonly parent: number;
  readonly bone: number;
  readonly offset: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly collision: boolean;
  readonly fixedRotation: boolean;
}

function readTriple(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const [x, y, z] = value.map(Number) as [number, number, number];
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) ? [x, y, z] : null;
}

export function readPlayerAttach(value: unknown): IPlayerAttachMeta | null {
  if (value === null || typeof value !== "object") return null;
  const meta = value as Partial<Record<keyof IPlayerAttachMeta, unknown>>;
  const offset = readTriple(meta.offset);
  const rotation = readTriple(meta.rotation);
  if (typeof meta.parent !== "number" || typeof meta.bone !== "number" || !offset || !rotation) return null;
  return {
    parent: meta.parent,
    bone: meta.bone,
    offset,
    rotation,
    collision: meta.collision === true,
    fixedRotation: meta.fixedRotation !== false,
  };
}
