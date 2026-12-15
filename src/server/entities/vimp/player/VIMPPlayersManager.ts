import { existsSync, readFileSync } from "fs";
import * as path from "path";
import { type IPlayersManager, type IServerConnectAddress } from "../../common/player/IPlayersManager";
import { VIMPEntitiesManager } from "../entity/VIMPEntitiesManager";
import { VIMPPlayer } from "./VIMPPlayer";
import { fromVimpSeat } from "../vehicle/VIMPSeat";
import { type VIMPNetManager } from "../../../net/vimp/VIMPNetManager";
import { ServerInternalEventName } from "../../../net/common/events/types";
import { RockMod } from "../../../RockMod";
import type { PlayerDeath, PlayerDeathCause, PlayerDisconnectInfo, VoiceProximityRange } from "@vimp-mp/types/server";
import { detectVIMPCombatCapabilities } from "./VIMPCombatApi";
import { toSlotLimit } from "../../common/player/toSlotLimit";

/** GTA death-cause hashes (joaat), as RAGE reports them when no weapon is involved; 0 = unknown. */
const DEATH_CAUSE_HASH: Record<PlayerDeathCause, number> = {
  drown: 0xff58c4fb, // WEAPON_DROWNING
  fall: 0xcdc174b0, // WEAPON_FALL
  fire: 0xdf8e89eb, // WEAPON_FIRE
  explosion: 0x2024f4e8, // WEAPON_EXPLOSION
  vehicle: 0xa36d413e, // WEAPON_RUN_OVER_BY_CAR
  melee: 0xa2719263, // WEAPON_UNARMED
  weapon: 0, // the weapon hash is unknown
  npc: 0, // an NPC's weapon that VIMP did not name
  other: 0,
  script: 0, // health set to 0 by a script
};

const getDeathReason = (death: PlayerDeath): number => death.weapon ?? DEATH_CAUSE_HASH[death.cause] ?? 0;

/** RAGE `playerQuit` exit types: "disconnect", "timeout" or "kicked". */
const QUIT_EXIT_TYPE: Record<string, string> = {
  quit: "disconnect",
  replaced: "disconnect",
  error: "disconnect",
  timeout: "timeout",
  kicked: "kicked",
};

/** Builds without the second `playerDisconnected` argument report a plain disconnect. */
const toQuitReason = (info: PlayerDisconnectInfo | undefined): [exitType: string, reason: string] => [
  (info && QUIT_EXIT_TYPE[info.type]) ?? "disconnect",
  info?.reason ?? "",
];

/** The VIMP server's default when config.json has no `max_players`. */
const VIMP_DEFAULT_MAX_PLAYERS = 100;

/** The VIMP server loads config.json from its working directory, the same one the resource runs in. */
function readConfigMaxPlayers(): number | null {
  const filePath = path.join(process.cwd(), "config.json");
  if (!existsSync(filePath)) return null;
  try {
    const config = JSON.parse(readFileSync(filePath, "utf8")) as Record<string, unknown>;
    return config["max_players"] === undefined ? VIMP_DEFAULT_MAX_PLAYERS : toSlotLimit(config["max_players"]);
  } catch (error) {
    console.warn(`[rock-mod] Cannot read max_players from ${filePath}:`, error);
    return null;
  }
}

export class VIMPPlayersManager extends VIMPEntitiesManager<VIMPPlayer> implements IPlayersManager {
  public constructor(net: VIMPNetManager) {
    super({
      baseObjectsType: "player",
    });
    this._init(net);
  }

  private _configMaxPlayers?: number | null;

  private _configVoiceRange: VoiceProximityRange | null = null;

  private _voiceRangeWarned = false;

  /** `vimp.players.maxPlayers` when the server exposes it, otherwise `max_players` of the server's config.json. */
  public get maxPlayers(): number | null {
    const players = vimp.players;
    if ("maxPlayers" in players) return toSlotLimit(players.maxPlayers);
    if (this._configMaxPlayers === undefined) this._configMaxPlayers = readConfigMaxPlayers();
    return this._configMaxPlayers;
  }

  /** The client address is not exposed to scripts. */
  public get connectAddress(): IServerConnectAddress | null {
    return null;
  }

  /** VIMP scripts cannot create player bots, and server peds are not simulated (no dynamic peds). */
  public createPedPlayer(): VIMPPlayer {
    throw new Error("[rock-mod] VIMP: a ped cannot join as a player (no script player bots, no dynamic peds)");
  }

  public destroyPedPlayer(): void {
    throw new Error("[rock-mod] VIMP: a ped cannot join as a player (no script player bots, no dynamic peds)");
  }

  /**
   * The VIMP server routes and fades proximity voice itself; this moves its range.
   * `null` puts back the range from the server config.
   */
  public setVoiceProximityRange(range: number | null): void {
    if (range !== null && !(Number.isFinite(range) && range > 0)) {
      throw new Error(`[rock-mod] Proximity voice range must be a positive number, got ${range}`);
    }
    if (vimp.supportsVoiceProximityRange !== true) {
      if (!this._voiceRangeWarned) {
        this._voiceRangeWarned = true;
        console.warn(
          "[rock-mod] VIMP: no vimp.supportsVoiceProximityRange on this server; proximity voice keeps the range from the server config",
        );
      }
      return;
    }
    if (!this._configVoiceRange) this._configVoiceRange = vimp.voice.getProximityRange();
    const config = this._configVoiceRange;
    const maxDistance = range ?? config.maxDistance;
    // Keeps the config's fade start, scaled down when it would not fit under the new range.
    const fullVolumeDistance =
      config.fullVolumeDistance < maxDistance
        ? config.fullVolumeDistance
        : maxDistance * (config.fullVolumeDistance / config.maxDistance);
    if (!vimp.voice.setProximityRange(maxDistance, fullVolumeDistance)) {
      console.warn(`[rock-mod] VIMP: proximity voice range ${maxDistance} refused; reason in the VIMP server log`);
    }
  }

  public getByName(name: string): VIMPPlayer {
    const player = this.findByName(name);

    if (!player) {
      throw new Error(`Player with name ${name} not found`);
    }

    return player;
  }

  public findByName(name: string): VIMPPlayer | null {
    for (const player of this.iterator.all()) {
      if (player.name === name) {
        return player;
      }
    }

    return null;
  }

  public getBySocialClub(socialClub: string): VIMPPlayer {
    const player = this.findBySocialClub(socialClub);

    if (!player) {
      throw new Error(`Player with socialClub ${socialClub} not found`);
    }

    return player;
  }

  public findBySocialClub(socialClub: string): VIMPPlayer | null {
    for (const player of this.iterator.all()) {
      if (player.socialClub === socialClub) {
        return player;
      }
    }

    return null;
  }

  private _init(net: VIMPNetManager): void {
    net.events.onInternal({
      playerConnected: (vimpPlayer) => {
        detectVIMPCombatCapabilities(vimpPlayer);
        // Match RAGE: the platform neither revives nor fades out the dead, the script decides.
        if ("autoRespawn" in vimpPlayer) vimpPlayer.autoRespawn = false;
        if ("deathFade" in vimpPlayer) vimpPlayer.deathFade = false;
        const player = new VIMPPlayer({ vimpPlayer });
        this.registerBaseObject(player);
        net.events.emitInternal(ServerInternalEventName.PlayerConnected, player);
      },
      playerDisconnected: (vimpPlayer, info?: PlayerDisconnectInfo) => {
        const player = this.getByID(vimpPlayer.id);
        const [exitType, reason] = toQuitReason(info);
        net.events.emitInternal(ServerInternalEventName.PlayerQuit, player, exitType, reason);
        this.unregisterBaseObject(player);
        net.events.emitInternal(ServerInternalEventName.PlayerDisconnected, player);
      },
      playerDeath: (vimpPlayer, death) => {
        // VIMP reserves playerDeath for server events starting with the combat API.
        if (typeof vimpPlayer.spawn !== "function") return;

        const player = this.findByID(vimpPlayer.id);
        if (!player) return;
        const killer = death.killer ? this.findByID(death.killer.id) : null;

        net.events.emitInternal(ServerInternalEventName.PlayerDeath, player, getDeathReason(death), killer);
      },
      playerWeaponShot: (vimpPlayer, shot) => {
        if (!detectVIMPCombatCapabilities(vimpPlayer).weaponShotCheck) return;
        const player = this.findByID(vimpPlayer.id);
        if (!player) return;

        net.events.emitInternal(
          ServerInternalEventName.PlayerWeaponShotCheck,
          player,
          Object.freeze({
            weapon: shot.weapon,
            ammoInClip: shot.clip,
            accepted: shot.accepted,
            rejection: shot.rejection,
          }),
        );
        if (typeof shot.clip === "number") {
          net.events.emitInternal(
            ServerInternalEventName.PlayerWeaponClip,
            player,
            Object.freeze({ weapon: shot.weapon, ammoInClip: shot.clip }),
          );
        }
      },
      playerAnimationEnd: (vimpPlayer, kind, reason) => {
        const player = this.findByID(vimpPlayer.id);
        if (!player) return;
        net.events.emitInternal(ServerInternalEventName.PlayerAnimationEnd, player, kind, reason);
      },
      entityDetached: (child, parent, reason) => {
        // Attached objects are handled by the attachments sync; only players hung by `attachTo` are reported.
        if (vimp.players.getById(child.id) !== child) return;
        const player = this.findByID(child.id);
        if (!player) return;
        const parentPlayer = parent && vimp.players.getById(parent.id) === parent ? this.findByID(parent.id) : null;
        net.events.emitInternal(ServerInternalEventName.PlayerDetached, player, parentPlayer, reason);
      },
      playerDimensionChange: (vimpPlayer, oldDim, newDim) => {
        const player = this.findByID(vimpPlayer.id);
        if (!player) return;
        net.events.emitInternal(ServerInternalEventName.PlayerDimensionChange, player, oldDim, newDim);
      },
      playerEnterVehicle: (vimpPlayer, vimpVehicle, seat) => {
        const player = this.findByID(vimpPlayer.id);
        const vehicle = RockMod.instance.vehicles.findByID(vimpVehicle.id);
        if (!player || !vehicle) return;

        net.events.emitInternal(ServerInternalEventName.PlayerEnterVehicle, player, vehicle, fromVimpSeat(seat));
      },
      playerExitVehicle: (vimpPlayer, vimpVehicle) => {
        const player = this.findByID(vimpPlayer.id);
        const vehicle = RockMod.instance.vehicles.findByID(vimpVehicle.id);
        if (!player || !vehicle) return;

        net.events.emitInternal(ServerInternalEventName.PlayerExitVehicle, player, vehicle);
      },
    });
  }
}
