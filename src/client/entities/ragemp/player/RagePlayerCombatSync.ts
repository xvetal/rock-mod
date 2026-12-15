import {
  PLAYER_HEALTH_RECHARGE_META,
  PLAYER_WEAPON_COMPONENTS_META,
  RAGE_WEAPON_CLIP_EVENT,
  RAGE_WEAPON_SHOT_EVENT,
  readPlayerWeaponComponents,
} from "@shared/internal/ragePlayerSyncMeta";

const GIVE_WEAPON_COMPONENT_TO_PED = "0xD966D51AA5B28BB9";
const REMOVE_WEAPON_COMPONENT_FROM_PED = "0x1E8BE90C74FB4C09";
const HAS_PED_GOT_WEAPON_COMPONENT = "0xC593212475FAE340";

const TICK_INTERVAL_MS = 250;

function isPlayer(entity: EntityMp | null | undefined): entity is PlayerMp {
  return !!entity && (entity.type as string) === "player";
}

function streamedHandle(player: PlayerMp | null | undefined): number {
  if (!player || !mp.players.exists(player)) return 0;
  return Number(player.handle) || 0;
}

/** Natives take hashes as signed 32-bit numbers. */
const signed = (hash: number): number => hash | 0;

/**
 * What RAGE does not sync for combat: weapon components the server gave (on every streaming client and
 * the owner, kept through weapon re-gives), the clip reported after each shot, the health recharge.
 */
export class RagePlayerCombatSync {
  /** Remote id → weapon hash → component hashes the server gave. */
  private readonly _components = new Map<number, Map<number, number[]>>();

  private _lastTickAt = 0;

  public register(): void {
    mp.events.addDataHandler(PLAYER_WEAPON_COMPONENTS_META, (entity: EntityMp, value: unknown) => {
      if (isPlayer(entity)) this._setComponents(entity, value);
    });
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (isPlayer(entity)) this._seed(entity);
    });
    mp.events.add("playerQuit", (player: PlayerMp) => {
      if (player) this._components.delete(player.remoteId);
    });
    mp.events.addDataHandler(PLAYER_HEALTH_RECHARGE_META, (entity: EntityMp) => {
      if (entity === mp.players.local) this._applyHealthRecharge();
    });
    // The game gives the default recharge back on respawn.
    mp.events.add("playerSpawn", (player: PlayerMp) => {
      if (player === mp.players.local) this._applyHealthRecharge();
    });
    mp.events.add("playerWeaponShot", () => this._reportShot());
    mp.events.add(RAGE_WEAPON_CLIP_EVENT, (weapon: unknown, clip: unknown) => this._setClip(weapon, clip));
    mp.events.add("render", () => {
      const now = Date.now();
      if (now - this._lastTickAt < TICK_INTERVAL_MS) return;
      this._lastTickAt = now;
      try {
        this._components.forEach((weapons, remoteId) => this._applyHeld(remoteId, weapons));
      } catch (error) {
        console.warn("[PlayerWeaponSync] failed to apply components:", error);
      }
    });

    if (mp.players.local) this._seed(mp.players.local);
    for (const player of mp.players.streamed) this._seed(player);
    this._applyHealthRecharge();
  }

  private _applyHealthRecharge(): void {
    const local = mp.players.local;
    if (!local) return;
    const value = Number(local.getVariable(PLAYER_HEALTH_RECHARGE_META) ?? 1);
    mp.game.player.setHealthRechargeMultiplier(Number.isFinite(value) && value >= 0 ? value : 1);
  }

  private _seed(player: PlayerMp): void {
    this._setComponents(player, player.getVariable(PLAYER_WEAPON_COMPONENTS_META));
  }

  private _setComponents(player: PlayerMp, value: unknown): void {
    const next = readPlayerWeaponComponents(value);
    const previous = this._components.get(player.remoteId);
    const handle = streamedHandle(player);
    // Components the server took off are removed here; the held ones are attached by the tick.
    if (previous && handle !== 0) {
      previous.forEach((components, weapon) => {
        const kept = next.get(weapon) ?? [];
        for (const component of components) {
          if (!kept.includes(component)) {
            mp.game.invoke(REMOVE_WEAPON_COMPONENT_FROM_PED, handle, signed(weapon), signed(component));
          }
        }
      });
    }
    if (next.size === 0) this._components.delete(player.remoteId);
    else this._components.set(player.remoteId, next);
  }

  // A re-given weapon loses its components in the game: the held weapon is checked each tick.
  private _applyHeld(remoteId: number, weapons: Map<number, number[]>): void {
    const player = mp.players.atRemoteId(remoteId);
    const handle = streamedHandle(player);
    if (!player || handle === 0) return;
    const weapon = Number(player.weapon) >>> 0;
    const components = weapons.get(weapon);
    if (!components) return;
    for (const component of components) {
      if (mp.game.invoke(HAS_PED_GOT_WEAPON_COMPONENT, handle, signed(weapon), signed(component))) continue;
      mp.game.invoke(GIVE_WEAPON_COMPONENT_TO_PED, handle, signed(weapon), signed(component));
    }
  }

  private _reportShot(): void {
    const local = mp.players.local;
    if (!local) return;
    const weapon = Number(local.weapon) >>> 0;
    const clip = Number(local.getAmmoInClip(weapon));
    if (!Number.isFinite(clip)) return;
    mp.events.callRemote(RAGE_WEAPON_SHOT_EVENT, weapon, Math.max(0, Math.floor(clip)));
  }

  private _setClip(weapon: unknown, clip: unknown): void {
    const local = mp.players.local;
    if (!local || typeof weapon !== "number" || typeof clip !== "number") return;
    mp.game.weapon.setAmmoInClip(local.handle, signed(weapon), Math.max(0, Math.floor(clip)));
  }
}
