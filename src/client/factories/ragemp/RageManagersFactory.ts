import { type IManagersFactory } from "../common/IManagersFactory";
import { type IClientCapabilities } from "../../capabilities/ICapabilities";
import { RageBlipsManager } from "@RockMod/client/entities/ragemp/blip/RageBlipsManager";
import { RageColshapesManager } from "@RockMod/client/entities/ragemp/colshape/RageColshapesManager";
import { RageMarkersManager } from "@RockMod/client/entities/ragemp/marker/RageMarkersManager";
import { RageObjectsManager } from "@RockMod/client/entities/ragemp/object/RageObjectsManager";
import { RagePedsManager } from "@RockMod/client/entities/ragemp/ped/RagePedsManager";
import { RagePlayersManager } from "@RockMod/client/entities/ragemp/player/RagePlayersManager";
import { RageVehiclesManager } from "@RockMod/client/entities/ragemp/vehicle/RageVehiclesManager";
import { RageNetManager } from "@RockMod/client/net/ragemp/RageNetManager";
import { RageUtilsManager } from "@RockMod/client/utils/ragemp/RageUtilsManager";
import { RageBrowserManager } from "@RockMod/client/game/ragemp/browser/RageBrowserManager";
import { RageChatManager } from "@RockMod/client/game/ragemp/chat/RageChatManager";
import { RageCameraManager } from "@RockMod/client/entities/ragemp/camera/RageCameraManager";
import { RageCursorManager } from "@RockMod/client/game/ragemp/cursor/RageCursorManager";
import { RageStorageManager } from "@RockMod/client/game/ragemp/storage/RageStorageManager";
import { RageGraphicsManager } from "@RockMod/client/game/ragemp/graphics/RageGraphicsManager";
import { RageGuiManager } from "@RockMod/client/game/ragemp/gui/RageGuiManager";
import { RageRaycastingManager } from "@RockMod/client/game/ragemp/raycasting/RageRaycastingManager";
import { RageNativeCallerManager } from "@RockMod/client/game/ragemp/native/RageNativeCallerManager";
import { RageStreamingManager } from "@RockMod/client/game/ragemp/streaming/RageStreamingManager";
import { RageVoiceChatManager } from "@RockMod/client/game/ragemp/voiceChat/RageVoiceChatManager";
import { RageLocalPlayerManager } from "@RockMod/client/game/ragemp/localPlayer/RageLocalPlayerManager";
import { RageControlsManager } from "@RockMod/client/game/ragemp/controls/RageControlsManager";
import { RageKeysManager } from "@RockMod/client/game/ragemp/keys/RageKeysManager";
import { RageGameplayManager } from "@RockMod/client/game/ragemp/gameplay/RageGameplayManager";
import { RageGameCameraManager } from "@RockMod/client/game/ragemp/camera/RageGameCameraManager";
import { RageUiManager } from "@RockMod/client/game/ragemp/ui/RageUiManager";
import { RageNametagsManager } from "@RockMod/client/game/ragemp/nametags/RageNametagsManager";
import { RagePathfindManager } from "@RockMod/client/game/ragemp/pathfind/RagePathfindManager";
import { RageZoneManager } from "@RockMod/client/game/ragemp/zone/RageZoneManager";
import { RageInteriorManager } from "@RockMod/client/game/ragemp/interior/RageInteriorManager";
import { RageWeaponManager } from "@RockMod/client/game/ragemp/weapon/RageWeaponManager";
import { RageGameObjectManager } from "@RockMod/client/game/ragemp/object/RageGameObjectManager";
import { RageConsoleManager } from "@RockMod/client/console/ragemp/RageConsoleManager";

export class RageManagersFactory implements IManagersFactory {
  public createNetManager(): RageNetManager {
    return new RageNetManager();
  }

  public createBlipsManager(): RageBlipsManager {
    return new RageBlipsManager();
  }

  public createColshapesManager(): RageColshapesManager {
    return new RageColshapesManager();
  }

  public createMarkersManager(): RageMarkersManager {
    return new RageMarkersManager();
  }

  public createObjectsManager(): RageObjectsManager {
    return new RageObjectsManager();
  }

  public createPedsManager(): RagePedsManager {
    return new RagePedsManager();
  }

  public createPlayersManager(): RagePlayersManager {
    return new RagePlayersManager();
  }

  public createUtilsManager(): RageUtilsManager {
    return new RageUtilsManager();
  }

  public createVehiclesManager(): RageVehiclesManager {
    return new RageVehiclesManager();
  }

  public createBrowserManager(): RageBrowserManager {
    return new RageBrowserManager();
  }

  public createChatManager(): RageChatManager {
    return new RageChatManager();
  }

  public createCursorManager(): RageCursorManager {
    return new RageCursorManager();
  }

  public createGuiManager(): RageGuiManager {
    return new RageGuiManager();
  }

  public createRaycastingManager(): RageRaycastingManager {
    return new RageRaycastingManager();
  }

  public createVoiceChatManager(): RageVoiceChatManager {
    return new RageVoiceChatManager();
  }

  public createCameraManager(): RageCameraManager {
    return new RageCameraManager();
  }

  public createStorageManager(): RageStorageManager {
    return new RageStorageManager();
  }

  public createGraphicsManager(): RageGraphicsManager {
    return new RageGraphicsManager();
  }

  public createNativeManager(): RageNativeCallerManager {
    return new RageNativeCallerManager();
  }

  public createStreamingManager(): RageStreamingManager {
    return new RageStreamingManager();
  }

  public createLocalPlayerManager(): RageLocalPlayerManager {
    return new RageLocalPlayerManager();
  }

  public createControlsManager(): RageControlsManager {
    return new RageControlsManager();
  }

  public createKeysManager(): RageKeysManager {
    return new RageKeysManager();
  }

  public createGameplayManager(): RageGameplayManager {
    return new RageGameplayManager();
  }

  public createGameCameraManager(): RageGameCameraManager {
    return new RageGameCameraManager();
  }

  public createUiManager(): RageUiManager {
    return new RageUiManager();
  }

  public createNametagsManager(): RageNametagsManager {
    return new RageNametagsManager();
  }

  public createPathfindManager(): RagePathfindManager {
    return new RagePathfindManager();
  }

  public createZoneManager(): RageZoneManager {
    return new RageZoneManager();
  }

  public createInteriorManager(): RageInteriorManager {
    return new RageInteriorManager();
  }

  public createWeaponManager(): RageWeaponManager {
    return new RageWeaponManager();
  }

  public createGameObjectManager(): RageGameObjectManager {
    return new RageGameObjectManager();
  }

  public createConsoleManager(): RageConsoleManager {
    return new RageConsoleManager();
  }

  public createCapabilities(): IClientCapabilities {
    return Object.freeze({
      combat: Object.freeze({
        noAutoReload: false,
        noAutoSwap: false,
        weaponShot: true,
        damageEvents: true,
        damageCancel: true,
      }),
      peds: Object.freeze({ controllerChange: true }),
      players: Object.freeze({ lateStreamAnimation: false }),
      input: Object.freeze({ click: true }),
      browser: Object.freeze({ domReady: true }),
      net: Object.freeze({ rpcToServer: true, sharedDataScope: "global" as const }),
      graphics: Object.freeze({
        entityOverlay: Object.freeze({
          contour: true,
          throughWalls: true,
          width: true,
          fill: true,
          peds: true,
          layer: false,
          outerLine: false,
          progress: false,
          flash: false,
          occludedPattern: false,
        }),
      }),
    });
  }
}
