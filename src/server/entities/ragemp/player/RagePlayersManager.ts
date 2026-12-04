import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RagePlayer } from "./RagePlayer";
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

/** Player methods that would reach a game client; a ped player has none. */
const PED_PLAYER_CLIENT_CALLS = ["_call", "_callProc", "_callFloat", "_callHash", "_invoke", "_setVariable"];

export class RagePlayersManager extends RageEntitiesManager<RagePlayer> implements IPlayersManager {
  /** Player id → ped of players made by `createPedPlayer`. */
  private readonly _pedPlayers = new Map<number, PedMp>();

  /** Platform wrapper → player, so a quit for a reused id cannot remove the next owner. */
  private readonly _sessions = new WeakMap<PlayerMp, RagePlayer>();

  private readonly _leaving = new WeakSet<RagePlayer>();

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
    return this.getByID(id);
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

  private _init(net: RageNetManager): void {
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
        if (this._leaving.has(player)) return;
        this._leaving.add(player);
        try {
          net.events.emitInternal(ServerInternalEventName.PlayerQuit, player, exitType, reason);
        } finally {
          this.unregisterBaseObject(player);
          net.events.emitInternal(ServerInternalEventName.PlayerDisconnected, player);
        }
      },
      playerDeath: (mpPlayer, reason, killer) => {
        const player = this.getByID(mpPlayer.id);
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
