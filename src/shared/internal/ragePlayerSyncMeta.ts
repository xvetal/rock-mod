/** Components the server gave a player's weapons where the server cannot attach them: weapon hash → component hashes. */
export const PLAYER_WEAPON_COMPONENTS_META = "rockMod:weaponComponents";

export type PlayerWeaponComponentsMeta = Readonly<Record<string, readonly number[]>>;

const MAX_COMPONENTS_PER_WEAPON = 32;

/** Weapon hash → component hashes, all unsigned; malformed entries are dropped. */
export function readPlayerWeaponComponents(value: unknown): Map<number, number[]> {
  const result = new Map<number, number[]>();
  if (value === null || typeof value !== "object") return result;
  for (const [weapon, list] of Object.entries(value as Record<string, unknown>)) {
    const weaponHash = Number(weapon) >>> 0;
    if (!Number.isFinite(Number(weapon)) || !Array.isArray(list)) continue;
    const components = list
      .slice(0, MAX_COMPONENTS_PER_WEAPON)
      .filter((hash): hash is number => typeof hash === "number" && Number.isFinite(hash))
      .map((hash) => hash >>> 0);
    if (components.length > 0) result.set(weaponHash, components);
  }
  return result;
}

export function toPlayerWeaponComponentsMeta(
  map: ReadonlyMap<number, readonly number[]>,
): PlayerWeaponComponentsMeta | null {
  if (map.size === 0) return null;
  const meta: Record<string, readonly number[]> = {};
  map.forEach((components, weapon) => {
    if (components.length > 0) meta[String(weapon >>> 0)] = components.slice();
  });
  return Object.keys(meta).length > 0 ? meta : null;
}

/** Health recharge multiplier of a player, applied by its own client; missing = game default. */
export const PLAYER_HEALTH_RECHARGE_META = "rockMod:healthRecharge";

/** Client → server: the local player fired `(weaponHash, roundsLeftInClip)`. */
export const RAGE_WEAPON_SHOT_EVENT = "rockMod:weaponShot";

/** Server → client: put `(weaponHash, clip)` rounds in the clip of the local player's weapon. */
export const RAGE_WEAPON_CLIP_EVENT = "rockMod:weaponClip";

/** Proximity voice range in metres, published on every player; missing = proximity voice off. */
export const RAGE_VOICE_RANGE_META = "rockMod:voiceRange";
