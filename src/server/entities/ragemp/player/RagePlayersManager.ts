import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RagePlayer } from "./RagePlayer";
import { ragePlayerAttachments } from "./RagePlayerAttachments";
import {
  type IPedPlayerCreateOptions,
  type IPlayersManager,
  type IServerConnectAddress,
} from "../../common/player/IPlayersManager";
import { type IPlayer } from "../../common/player/IPlayer";
import { type RageNetManager } from "../../../net/ragemp/RageNetManager";
import { ServerInternalEventName } from "../../../net/common/events/types";
import { RockMod } from "../../../RockMod";
import { type RageVehicle } from "../vehicle/RageVehicle";
import { toSlotLimit } from "../../common/player/toSlotLimit";
import { RAGE_VOICE_RANGE_META, RAGE_WEAPON_SHOT_EVENT } from "../../../../shared/internal/ragePlayerSyncMeta";

const VOICE_PROXIMITY_INTERVAL_MS = 500;

// The game does not kill a ped left at exactly zero health, so RAGE sends no death for it.
const ZERO_HEALTH_CHECK_MS = 500;

/** Player methods that would reach a game client; a ped player has none. */
const PED_PLAYER_CLIENT_CALLS = ["_call", "_callProc", "_callFloat", "_callHash", "_invoke", "_setVariable"];

export class RagePlayersManager extends RageEntitiesManager<RagePlayer> implements IPlayersManager {
  /** Player id → ped of players made by `createPedPlayer`. */
  private readonly _pedPlayers = new Map<number, PedMp>();

  /** Platform wrapper → player, so a quit for a reused id cannot remove the next owner. */
  private readonly _sessions = new WeakMap<PlayerMp, RagePlayer>();

  private readonly _leaving = new WeakSet<RagePlayer>();

  private _voiceRange: number | null = null;

  private _voiceTimer: ReturnType<typeof setInterval> | null = null;

  /**
   * Players at zero health: `pending` for one check (a client death may still arrive), then `reported`.
   * `reported` is one death episode: it ends only when health goes above zero (revive or respawn).
   */
  private readonly _zeroHealth = new Map<RagePlayer, "pending" | "reported">();

  public constructor(net: RageNetManager) {
    super({
      baseObjectsType: "player",
      ownsRemoval: true,
    });
    this._init(net);
  }

  public get maxPlayers(): number | null {
    return toSlotLimit(mp.config.maxplayers);
  }

  public get connectAddress(): IServerConnectAddress {
    return { host: mp.config.bind || "127.0.0.1", port: mp.config.port || 22005 };
  }

  public getByName(name: string): RagePlayer {
    const player = this.findByName(name);

    if (!player) {
      throw new Error(`Player with name ${name} not found`);
    }

    return player;
  }

  public findByName(name: string): RagePlayer | null {
    for (const player of this.iterator.all()) {
      if (player.name === name) {
        return player;
      }
    }

    return null;
  }

  public getBySocialClub(socialClub: string): RagePlayer {
    const player = this.findBySocialClub(socialClub);

    if (!player) {
      throw new Error(`Player with socialClub ${socialClub} not found`);
    }

    return player;
  }

  public findBySocialClub(socialClub: string): RagePlayer | null {
    for (const player of this.iterator.all()) {
      if (player.socialClub === socialClub) {
        return player;
      }
    }

    return null;
  }

  public createPedPlayer(options: IPedPlayerCreateOptions): RagePlayer {
    const { position } = options;
    const ped = mp.peds.new(mp.joaat(options.model), new mp.Vector3(position.x, position.y, position.z), {
      dynamic: true,
      dimension: this.physicalDimension(options.dimension, true),
    });
    const fake = ped as unknown as Record<string, unknown>;
    const pedId = ped.id;

    // Ped ids start at 0 and would shadow real players, so the ped answers to the given id.
    try {
      Object.defineProperty(ped, "id", { value: options.id, configurable: true, enumerable: true, writable: false });
    } catch {
      /* native property: the ped keeps its own id */
    }
    const id = ped.id;
    if (id !== options.id) console.warn(`[rock-mod] Cannot give ped ${pedId} the id ${options.id}; it keeps its own`);
    if (this.findByID(id)) {
      this._destroyPed(ped);
      throw new Error(`[rock-mod] Player id ${id} is taken, ped ${pedId} cannot join as a player`);
    }

    const noop = (): void => {};
    for (const key of PED_PLAYER_CLIENT_CALLS) fake[key] = noop;
    fake["name"] = options.name;
    fake["socialClub"] = options.socialClub;
    fake["ip"] = "127.0.0.1";
    fake["serial"] = options.serial;
    fake["isDead"] = false;
    fake["weapon"] = 0;
    fake["weaponAmmo"] = 0;
    const poolProto = (mp.players.constructor as { prototype?: object }).prototype;
    if (poolProto) {
      for (const key of Object.getOwnPropertyNames(poolProto)) {
        if (!(key in fake) && key !== "constructor") fake[key] = (poolProto as Record<string, unknown>)[key];
      }
    }

    (mp.players as unknown as Record<number, unknown>)[id] = ped;
    this._pedPlayers.set(id, ped);
    try {
      this._join(ped as unknown as PlayerMp);
    } catch (error) {
      const registered = this.findByID(id);
      if (registered) this.unregisterBaseObject(registered);
      this._forgetPedPlayer(id);
      throw error;
    }
    const player = this.getByID(id);
    player.keepRequestedDimension(options.dimension ?? 0);
    return player;
  }

  public setVoiceProximityRange(range: number | null): void {
    if (range !== null && !(Number.isFinite(range) && range > 0)) {
      throw new Error(`[rock-mod] Proximity voice range must be a positive number, got ${range}`);
    }
    this._voiceRange = range;
    if (range === null) {
      if (this._voiceTimer) clearInterval(this._voiceTimer);
      this._voiceTimer = null;
      this._syncVoiceProximity();
      return;
    }
    if (!this._voiceTimer) {
      this._voiceTimer = setInterval(() => this._syncVoiceProximity(), VOICE_PROXIMITY_INTERVAL_MS);
    }
    this._syncVoiceProximity();
  }

  /** Each player is heard by the other real players within range in its dimension. */
  private _syncVoiceProximity(): void {
    const range = this._voiceRange;
    for (const player of this.iterator.all()) {
      if (this._pedPlayers.has(player.id)) continue;
      const targets = new Set<number>();
      const speaker = mp.players.at(player.id);
      // Clients fade the voices they hear over this range; RAGE has no distance volume of its own.
      if (speaker && (speaker.getVariable(RAGE_VOICE_RANGE_META) ?? null) !== range) {
        speaker.setVariable(RAGE_VOICE_RANGE_META, range);
      }
      if (range !== null) {
        if (!speaker) continue;
        mp.players.forEachInRange(speaker.position, range, speaker.dimension, (listener) => {
          if (listener.id !== speaker.id && !this._pedPlayers.has(listener.id)) targets.add(listener.id);
        });
      }
      try {
        player.setVoiceProximityTargets(targets);
      } catch (error) {
        console.error(`[rock-mod] Proximity voice sync failed for player ${player.id}:`, error);
      }
    }
  }

  public destroyPedPlayer(player: IPlayer): void {
    const id = player.id;
    if (!this._pedPlayers.has(id)) throw new Error(`[rock-mod] Player ${id} was not made by createPedPlayer`);
    const registered = this.findByID(id);
    if (registered) this.unregisterBaseObject(registered);
    this._forgetPedPlayer(id);
  }

  private _forgetPedPlayer(id: number): void {
    const ped = this._pedPlayers.get(id);
    this._pedPlayers.delete(id);
    try {
      delete (mp.players as unknown as Record<number, unknown>)[id];
    } catch {
      /* ignore */
    }
    if (ped) this._destroyPed(ped);
  }

  private _destroyPed(ped: PedMp): void {
    try {
      // Back to the native id, so entity events report the real ped.
      delete (ped as unknown as Record<string, unknown>)["id"];
    } catch {
      /* ignore */
    }
    try {
      ped.destroy();
    } catch {
      /* ped may already be gone */
    }
  }

  private _join(mpPlayer: PlayerMp): void {
    mpPlayer.isExists = (): boolean => mp.players.exists(mpPlayer);
    const player = new RagePlayer({
      mpEntity: mpPlayer,
    });

    this._sessions.set(mpPlayer, player);
    this.registerBaseObject(player);
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.PlayerConnected, player);
  }

  // A server-set zero is final: reported on the next tick instead of waiting for the check.
  private _onHealthSet(player: RagePlayer): void {
    if (this._pedPlayers.has(player.id)) return;
    if (player.health > 0) {
      // A revive closes the episode at once, so a death right after it is not taken for a repeat.
      this._zeroHealth.delete(player);
      return;
    }
    if (this._zeroHealth.get(player) === "reported") return;
    setImmediate(() => {
      try {
        if (this.findByID(player.id) !== player || player.health > 0) return;
        if (this._zeroHealth.get(player) !== "reported") this._reportZeroHealth(player);
      } catch (error) {
        console.error(`[rock-mod] Zero health check failed for player ${player.id}:`, error);
      }
    });
  }

  private _checkZeroHealth(): void {
    for (const player of this.iterator.all()) {
      // One broken player must not stop the check for others or throw out of the timer.
      try {
        this._checkPlayerZeroHealth(player);
      } catch (error) {
        console.error(`[rock-mod] Zero health check failed for player ${player.id}:`, error);
      }
    }
  }

  private _checkPlayerZeroHealth(player: RagePlayer): void {
    if (this._pedPlayers.has(player.id)) return;
    if (player.health > 0) {
      this._zeroHealth.delete(player);
      return;
    }
    const state = this._zeroHealth.get(player);
    if (state === undefined) this._zeroHealth.set(player, "pending");
    else if (state === "pending") this._reportZeroHealth(player);
  }

  private _reportZeroHealth(player: RagePlayer): void {
    this._zeroHealth.set(player, "reported");
    try {
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.PlayerDeath, player, 0, null);
    } catch (error) {
      console.error(`[rock-mod] Death at zero health failed for player ${player.id}:`, error);
    }
  }

  private _init(net: RageNetManager): void {
    RagePlayer.onHealthSet = (player): void => this._onHealthSet(player);
    RagePlayer.onSpawned = (player): void => {
      this._zeroHealth.delete(player);
    };
    setInterval(() => {
      try {
        this._checkZeroHealth();
      } catch (error) {
        console.error("[rock-mod] Zero health check failed:", error);
      }
    }, ZERO_HEALTH_CHECK_MS);
    mp.events.add(RAGE_WEAPON_SHOT_EVENT, (mpPlayer: PlayerMp, weapon: unknown, clip: unknown) => {
      const player = this.findByID(mpPlayer.id);
      if (!player || typeof weapon !== "number" || typeof clip !== "number") return;
      if (!player.reportWeaponClip(weapon, clip)) return;
      // The client's report is not a checked shot: only the clip, not `rm::playerWeaponShotCheck`.
      net.events.emitInternal(
        ServerInternalEventName.PlayerWeaponClip,
        player,
        Object.freeze({ weapon: weapon >>> 0, ammoInClip: Math.floor(clip) }),
      );
    });
    net.events.onInternal({
      playerJoin: (mpPlayer) => {
        this._join(mpPlayer);
      },
      playerQuit: (mpPlayer, exitType, reason) => {
        // RAGE may deliver the quit through a different wrapper for the same player.
        const player = this._sessions.get(mpPlayer) ?? this.findByID(mpPlayer.id);
        if (!player) {
          console.warn(`[rock-mod] playerQuit for unregistered player ${mpPlayer.id}`);
          return;
        }

        this._sessions.set(mpPlayer, player);
        this._zeroHealth.delete(player);
        ragePlayerAttachments.onQuit(player);
        if (this._leaving.has(player)) return;
        this._leaving.add(player);
        try {
          net.events.emitInternal(ServerInternalEventName.PlayerQuit, player, exitType, reason);
        } finally {
          // A stale entry may already have been replaced by the next owner of this id; leave that one alone.
          if (this.findByID(player.id) === player) {
            try {
              this.unregisterBaseObject(player);
            } catch (error) {
              console.error(`[rock-mod] Failed to unregister quitting player ${player.id}:`, error);
            }
            for (const other of this.iterator.all()) other.forgetVoiceListener(player.id);
            player.forgetVoiceListener(player.id);
          }
          net.events.emitInternal(ServerInternalEventName.PlayerDisconnected, player);
        }
      },
      playerDeath: (mpPlayer, reason, killer) => {
        const player = this.getByID(mpPlayer.id);
        // One death per episode: a ped killed again while lying at zero (knocked down) is not a second death.
        if (this._zeroHealth.get(player) === "reported" && player.health <= 0) return;
        this._zeroHealth.set(player, "reported");
        const killerPlayer = killer ? (RockMod.instance.players.findByID(killer.id) ?? null) : null;

        net.events.emitInternal(ServerInternalEventName.PlayerDeath, player, reason, killerPlayer);
      },
      playerDamage: (mpPlayer, healthLoss, armourLoss) => {
        const player = this.getByID(mpPlayer.id);

        net.events.emitInternal(ServerInternalEventName.PlayerDamage, player, healthLoss, armourLoss);
      },
      playerEnterVehicle: (mpPlayer, mpVehicle, seat) => {
        const player = this.getByID(mpPlayer.id);
        const vehicle = RockMod.instance.vehicles.findByID(mpVehicle.id) as RageVehicle | null;
        if (!vehicle) {
          return;
        }

        net.events.emitInternal(ServerInternalEventName.PlayerEnterVehicle, player, vehicle, seat);
      },
      playerExitVehicle: (mpPlayer, mpVehicle) => {
        const player = this.getByID(mpPlayer.id);
        const vehicle = RockMod.instance.vehicles.findByID(mpVehicle.id) as RageVehicle | null;
        if (!vehicle) {
          return;
        }

        net.events.emitInternal(ServerInternalEventName.PlayerExitVehicle, player, vehicle);
      },
    });
  }
}
