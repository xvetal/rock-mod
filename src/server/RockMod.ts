import { type INetManager } from "./net/common/INetManager";
import {
  type IBlipsManager,
  type IColshapesManager,
  type IMarkersManager,
  type IObjectsManager,
  type IPedsManager,
  type IPlayersManager,
  type IVehiclesManager,
} from "./entities";
import { type IUtilsManager } from "./utils";
import { type IManagersFactory } from "./factories/common/IManagersFactory";
import { type IWorldManager } from "./world";
import { type IServerCapabilities } from "./capabilities/ICapabilities";
import { type IServerLifecycle, type ServerStoppingHandler } from "./lifecycle";
import { type IServerCommands } from "./commands";
import { resolveRuntimePlatform } from "../shared/internal/runtimePlatform";
import { logSyncSupport } from "../shared/sync/support";
import { type ISyncManager, SyncManager } from "./sync";

type MultiplayerType = "RageMP" | "AltV" | "Mock" | "VIMP" | "RockSandbox";

/** Start-up settings of the RockSandbox runtime; other platforms ignore them. Defaults match the other platforms. */
export interface RockModSandboxOptions {
  /** `external` (default): the sandbox clock moves only through `world.setTime*`. */
  timeMode?: "automatic" | "external";
  /** Initial weather; `clear` by default. */
  weather?: "clear" | "cloudy" | "overcast";
  /** Applied to every player on connect; `false` by default, the mod respawns players itself. */
  autoRespawn?: boolean;
}

export interface RockModOptions {
  /** Detected from the runtime when omitted; a value that differs from the runtime throws. */
  multiplayer?: MultiplayerType;
  rockSandbox?: RockModSandboxOptions;
}

export class RockMod {
  private static _instance?: RockMod;

  public static async create(options: RockModOptions): Promise<RockMod> {
    if (this._instance) {
      throw new Error("RockMod already created");
    }

    const multiplayer = resolveRuntimePlatform("server", options.multiplayer);
    const managersFactory = await this._initManagersFactory(multiplayer, options);

    this._instance = new RockMod(managersFactory, multiplayer);
    logSyncSupport("server", multiplayer);

    return this._instance;
  }

  public static get instance(): RockMod {
    if (!this._instance) {
      throw new Error("RockMod is not created");
    }

    return this._instance;
  }

  private static async _initManagersFactory(
    multiplayer: MultiplayerType,
    options: RockModOptions,
  ): Promise<IManagersFactory> {
    switch (multiplayer) {
      case "AltV": {
        const { AltVManagersFactory } = await import("./factories/altv/AltVManagersFactory");
        return new AltVManagersFactory();
      }
      case "RageMP": {
        const { RageManagersFactory } = await import("./factories/ragemp/RageManagersFactory");
        return new RageManagersFactory();
      }
      case "Mock": {
        const { MockManagersFactory } = await import("./factories/mock/MockManagersFactory");
        return new MockManagersFactory();
      }
      case "VIMP": {
        const { VIMPManagersFactory } = await import("./factories/vimp/VIMPManagersFactory");
        return new VIMPManagersFactory();
      }
      case "RockSandbox": {
        const { RockSandboxManagersFactory } = await import("./factories/rock-sandbox/RockSandboxManagersFactory");
        return new RockSandboxManagersFactory(options.rockSandbox);
      }
    }
  }

  private readonly _net: INetManager;

  private readonly _blips: IBlipsManager;

  private readonly _colshapes: IColshapesManager;

  private readonly _markers: IMarkersManager;

  private readonly _objects: IObjectsManager;

  private readonly _peds: IPedsManager;

  private readonly _players: IPlayersManager;

  private readonly _utils: IUtilsManager;

  private readonly _vehicles: IVehiclesManager;

  private readonly _world: IWorldManager;

  private readonly _capabilities: IServerCapabilities;

  private readonly _lifecycle: IServerLifecycle;

  private readonly _commands: IServerCommands;

  private readonly _sync: ISyncManager;

  public get net(): INetManager {
    return this._net;
  }

  public get blips(): IBlipsManager {
    return this._blips;
  }

  public get colshapes(): IColshapesManager {
    return this._colshapes;
  }

  public get markers(): IMarkersManager {
    return this._markers;
  }

  public get objects(): IObjectsManager {
    return this._objects;
  }

  public get peds(): IPedsManager {
    return this._peds;
  }

  public get players(): IPlayersManager {
    return this._players;
  }

  public get utils(): IUtilsManager {
    return this._utils;
  }

  public get vehicles(): IVehiclesManager {
    return this._vehicles;
  }

  public get world(): IWorldManager {
    return this._world;
  }

  /** What the platform supports; check it instead of the platform name. */
  public get capabilities(): IServerCapabilities {
    return this._capabilities;
  }

  /** Things rock-mod keeps in sync itself, with the support table of the platform. */
  public get sync(): ISyncManager {
    return this._sync;
  }

  /**
   * Tells the platform that the application finished starting and may accept players.
   * Call once after full initialisation, never from `create()`; returns `false` on a repeated call.
   */
  public markReady(): boolean {
    return this._lifecycle.markReady();
  }

  /**
   * Runs `handler` when the server stops gracefully, after players are disconnected and
   * without `rm::playerDisconnected` for them: save online players here. The platform waits for
   * a returned promise within its own time limit. Returns `false` where the platform has no
   * graceful stop (currently every platform except RockSandbox); the handler is then never called.
   */
  public onStopping(handler: ServerStoppingHandler): boolean {
    return this._lifecycle.onStopping(handler);
  }

  /** How far the platform has applied the commands sent to players and entities. */
  public get commands(): IServerCommands {
    return this._commands;
  }

  protected constructor(managersFactory: IManagersFactory, multiplayer: MultiplayerType) {
    this._net = managersFactory.createNetManager();
    this._blips = managersFactory.createBlipsManager();
    this._colshapes = managersFactory.createColshapesManager();
    this._markers = managersFactory.createMarkersManager();
    this._objects = managersFactory.createObjectsManager();
    this._peds = managersFactory.createPedsManager();
    this._players = managersFactory.createPlayersManager(this._net);
    this._utils = managersFactory.createUtilsManager();
    this._vehicles = managersFactory.createVehiclesManager();
    this._world = managersFactory.createWorldManager();
    this._capabilities = managersFactory.createCapabilities();
    this._lifecycle = managersFactory.createLifecycle();
    this._commands = managersFactory.createCommands();
    this._sync = new SyncManager(multiplayer, managersFactory.createNativeAttachments?.() ?? null);
  }
}
