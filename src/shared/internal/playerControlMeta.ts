/** Synced player keys for the server freeze/collision policy; a missing key means the default state. */
export const PLAYER_CONTROL_META = {
  frozen: "rockMod:frozen",
  /** Value `{ keepPhysics: boolean }`. */
  collisionDisabled: "rockMod:collisionDisabled",
  noPlayerCollision: "rockMod:noPlayerCollision",
  /** Damage protection held by the player's own client where the server cannot block damage. */
  invincible: "rockMod:invincible",
} as const;

export const PLAYER_CONTROL_META_KEYS: readonly string[] = Object.values(PLAYER_CONTROL_META);
