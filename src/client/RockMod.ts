import { type INetManager } from "./net/common/INetManager";
import {
  type IBlipsManager,
  type ICameraManager,
  type IColshapesManager,
  type IMarkersManager,
  type IObjectsManager,
  type IPedsManager,
  type IPlayersManager,
  type IVehiclesManager,
} from "./entities";
import { type IUtilsManager } from "./utils";
import { type IManagersFactory } from "./factories/common/IManagersFactory";
import { type IGameManagers } from "@RockMod/client/game";
import { type IConsoleManager } from "@RockMod/client/console";
import { type IClientCapabilities } from "./capabilities/ICapabilities";
import { resolveRuntimePlatform } from "@shared/internal/runtimePlatform";
import { type IUiPageBridge, UiPageBridge } from "./game/common/browser/UiPageBridge";
import { getSyncSupport, logSyncSupport } from "@shared/sync/support";
import { AttachmentsApplier } from "./sync/AttachmentsApplier";
import { ClientSyncManager, type IClientSyncManager } from "./sync/ClientSyncManager";
import { NativeAttachmentObjects } from "./sync/NativeAttachmentObjects";

type MultiplayerType = "RageMP" | "AltV" | "Mock" | "VIMP" | "RockSandbox";

export interface RockModOptions {
  /** Detected from the runtime when omitted; a value that differs from the runtime throws. */
  multiplayer?: MultiplayerType;
}

export class RockMod {
  private static _instance?: RockMod;

  public static async create(options: RockModOptions): Promise<RockMod> {
    if (this._instance) {
      throw new Error("RockMod already created");
    }

    const multiplayer = resolveRuntimePlatform("client", options.multiplayer);
    const managersFactory = await this._initManagersFactory(multiplayer);

    this._instance = new RockMod(managersFactory, multiplayer);
    logSyncSupport("client", multiplayer);

    return this._instance;
  }

  public static get instance(): RockMod {
    if (!this._instance) {
      throw new Error("RockMod is not created");
    }

    return this._instance;
  }

  private static async _initManagersFactory(multiplayer: MultiplayerType): Promise<IManagersFactory> {
    switch (multiplayer) {
      case "RageMP": {
        const { RageManagersFactory } = await import("./factories/ragemp/RageManagersFactory");
        return new RageManagersFactory();
      }
      case "VIMP": {
        const { VIMPManagersFactory } = await import("./factories/vimp/VIMPManagersFactory");
        return new VIMPManagersFactory();
      }
      case "RockSandbox": {
        const { RockSandboxManagersFactory } = await import("./factories/rock-sandbox/RockSandboxManagersFactory");
        return new RockSandboxManagersFactory();
      }
      case "AltV":
      case "Mock": {
        throw new Error("This multiplayer type is not implemented yet on client side");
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

  private readonly _cameras: ICameraManager;

  private readonly _game: IGameManagers;

  private readonly _console: IConsoleManager;

  private readonly _capabilities: IClientCapabilities;

  private _uiPage?: IUiPageBridge;

  private readonly _sync: IClientSyncManager;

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

  public get cameras(): ICameraManager {
    return this._cameras;
  }

  public get game(): IGameManagers {
    return this._game;
  }

  public get console(): IConsoleManager {
    return this._console;
  }

  /** Bridge with the main CEF page (`game.browser`); the page side is `rock-mod/ui`. */
  public get uiPage(): IUiPageBridge {
    this._uiPage ??= new UiPageBridge(this._game.browser, this._net.events);
    return this._uiPage;
  }

  /** Things rock-mod keeps in sync itself, with the support table of the platform. */
  public get sync(): IClientSyncManager {
    return this._sync;
  }

  /** What the platform supports; check it instead of the platform name. */
  public get capabilities(): IClientCapabilities {
    return this._capabilities;
  }

  protected constructor(managersFactory: IManagersFactory, multiplayer: MultiplayerType) {
    this._net = managersFactory.createNetManager();
    this._blips = managersFactory.createBlipsManager();
    this._colshapes = managersFactory.createColshapesManager();
    this._markers = managersFactory.createMarkersManager();
    this._objects = managersFactory.createObjectsManager();
    this._peds = managersFactory.createPedsManager();
    this._players = managersFactory.createPlayersManager();
    this._utils = managersFactory.createUtilsManager();
    this._vehicles = managersFactory.createVehiclesManager();
    this._cameras = managersFactory.createCameraManager();
    this._console = managersFactory.createConsoleManager();
    this._capabilities = managersFactory.createCapabilities();

    this._game = {
      browser: managersFactory.createBrowserManager(),
      chat: managersFactory.createChatManager(),
      cursor: managersFactory.createCursorManager(),
      gui: managersFactory.createGuiManager(),
      raycasting: managersFactory.createRaycastingManager(),
      voiceChat: managersFactory.createVoiceChatManager(),
      storage: managersFactory.createStorageManager(),
      graphics: managersFactory.createGraphicsManager(),
      native: managersFactory.createNativeManager(),
      streaming: managersFactory.createStreamingManager(),
      localPlayer: managersFactory.createLocalPlayerManager(),
      controls: managersFactory.createControlsManager(),
      keys: managersFactory.createKeysManager(),
      gameplay: managersFactory.createGameplayManager(),
      camera: managersFactory.createGameCameraManager(),
      ui: managersFactory.createUiManager(),
      nametags: managersFactory.createNametagsManager(),
      pathfind: managersFactory.createPathfindManager(),
      zone: managersFactory.createZoneManager(),
      interior: managersFactory.createInteriorManager(),
      weapon: managersFactory.createWeaponManager(),
      object: managersFactory.createGameObjectManager(),
    };

    this._sync = new ClientSyncManager(
      multiplayer,
      this._createAttachmentsApplier(multiplayer),
      this._createNativeAttachmentObjects(multiplayer),
    );
  }

  private _createNativeAttachmentObjects(multiplayer: MultiplayerType): NativeAttachmentObjects | null {
    const usesNative = (["player", "vehicle"] as const).some(
      (kind) => getSyncSupport("attachments", multiplayer, kind).mode === "native",
    );
    if (!usesNative) return null;
    const native = new NativeAttachmentObjects(this._net);
    native.register();
    return native;
  }

  private _createAttachmentsApplier(multiplayer: MultiplayerType): AttachmentsApplier | null {
    const usesApplier = (["player", "vehicle"] as const).some(
      (kind) => getSyncSupport("attachments", multiplayer, kind).mode !== "none",
    );
    if (!usesApplier) return null;
    const applier = new AttachmentsApplier(
      this._net,
      this._players,
      this._vehicles,
      this._objects,
      this._game.streaming,
    );
    applier.register();
    return applier;
  }
}
