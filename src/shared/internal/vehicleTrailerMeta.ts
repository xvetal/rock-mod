/** How a tractor holds the towed vehicle: the trailer hitch, or a tow truck's hook. */
export type VehicleHitchKind = "trailer" | "tow";

/** Why a hitch ended; `physics` and `failed` are the pair coming apart in the game. */
export type VehicleTrailerDetachReason = "script" | "physics" | "failed" | "destroyed" | "dimension";

/** Synced hitch of the towed vehicle where the platform has no server hitch; missing = not hitched. */
export const VEHICLE_TRAILER_META = "rockMod:trailerHitch";

export interface IVehicleTrailerMeta {
  /** Remote id of the tractor. */
  readonly cab: number;
  readonly kind: VehicleHitchKind;
  /** The clients hitch the pair again when the game separates it. */
  readonly forced: boolean;
  /** Remote id of the one player who reports the pair coming apart, or `null`. */
  readonly watcher: number | null;
}

export function readVehicleTrailerMeta(value: unknown): IVehicleTrailerMeta | null {
  if (value === null || typeof value !== "object") return null;
  const meta = value as Partial<Record<keyof IVehicleTrailerMeta, unknown>>;
  if (typeof meta.cab !== "number" || meta.cab < 0) return null;
  return {
    cab: meta.cab,
    kind: meta.kind === "tow" ? "tow" : "trailer",
    forced: meta.forced === true,
    watcher: typeof meta.watcher === "number" ? meta.watcher : null,
  };
}

/** Client signals of the hitch watcher: the pair came apart, or it left the watcher's stream. */
export type VehicleTrailerSignal = "detached" | "resign";

/** RAGE client-to-server event of the hitch watcher: `(trailerRemoteId, signal)`. */
export const RAGE_TRAILER_SIGNAL_EVENT = "rockMod:trailerSignal";
