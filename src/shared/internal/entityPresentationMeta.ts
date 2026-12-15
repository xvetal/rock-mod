/** Stream-synced alpha of a player or vehicle (0-254) where the platform has no server alpha; missing = opaque. */
export const ENTITY_ALPHA_META = "rockMod:alpha";

/** Synced scenario name of a player where the platform cannot start scenarios on the server; missing = none. */
export const PLAYER_SCENARIO_META = "rockMod:scenario";

/** Alpha clamped to 0-255; non-finite values read as opaque. */
export function toEntityAlpha(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 255;
  return Math.min(255, Math.max(0, Math.round(value)));
}
