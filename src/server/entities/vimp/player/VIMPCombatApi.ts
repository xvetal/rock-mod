import type { Player as VimpPlayer } from "@vimp-mp/types/server";
import { type IServerCombatCapabilities } from "../../../capabilities/ICapabilities";

let detected: IServerCombatCapabilities | null = null;

type MemberCheck = (member: string) => boolean;

function detect(has: MemberCheck): IServerCombatCapabilities {
  detected = Object.freeze({
    weaponAmmo: has("getWeaponAmmo"),
    weaponClip: has("getWeaponClip") && has("setWeaponClip"),
    currentWeapon: has("setCurrentWeapon"),
    weaponComponents: has("giveWeaponComponent") && has("removeWeaponComponent"),
    healthRecharge: has("healthRecharge"),
    invincible: has("invincible"),
    autoRespawn: has("autoRespawn"),
    // The damage and shot events came with the same protocol as the per-player combat members.
    damageRequest: has("healthRecharge"),
    weaponShot: false,
    weaponShotCheck: has("healthRecharge"),
    weaponClipReport: has("healthRecharge"),
  });
  return detected;
}

/** Reads the server's combat API from a player object; the result is the same for every player. */
export function detectVIMPCombatCapabilities(player: VimpPlayer): IServerCombatCapabilities {
  return detected ?? detect((member) => member in player);
}

/** Servers with `vimp.players.supports` answer before anyone connects; older ones stay `null` until a player has connected. */
export function getVIMPCombatCapabilities(): IServerCombatCapabilities | null {
  if (detected) return detected;
  const players = vimp.players as typeof vimp.players & { supports?: MemberCheck };
  const supports = players.supports;
  if (typeof supports === "function") return detect((member) => supports.call(players, member));
  const player = players.all[0];
  return player ? detectVIMPCombatCapabilities(player) : null;
}
