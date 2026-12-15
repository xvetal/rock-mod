import { type IServerLifecycle, createServerLifecycle } from "../../lifecycle";
import { createServerCommands, type IServerCommands } from "../../commands";
import { type IManagersFactory } from "../common/IManagersFactory";
import { type IServerCapabilities, type IServerCombatCapabilities } from "../../capabilities/ICapabilities";
import { getVIMPCombatCapabilities } from "../../entities/vimp/player/VIMPCombatApi";
import { VIMPNetManager } from "../../net/vimp/VIMPNetManager";
import { VIMPBlipsManager } from "../../entities/vimp/blip/VIMPBlipsManager";
import { VIMPColshapesManager } from "../../entities/vimp/colshape/VIMPColshapesManager";
import { VIMPMarkersManager } from "../../entities/vimp/marker/VIMPMarkersManager";
import { VIMPObjectsManager } from "../../entities/vimp/object/VIMPObjectsManager";
import { VIMPPedsManager } from "../../entities/vimp/ped/VIMPPedsManager";
import { vimpSupportsDynamicPeds } from "../../entities/vimp/ped/VIMPPed";
import { VIMPPlayersManager } from "../../entities/vimp/player/VIMPPlayersManager";
import { VIMPUtilsManager } from "../../utils/vimp/VIMPUtilsManager";
import { VIMPVehiclesManager } from "../../entities/vimp/vehicle/VIMPVehiclesManager";
import { VIMPWorldManager } from "../../world/vimp/VIMPWorldManager";
import { VIMPNativeAttachments } from "../../sync/vimp/VIMPNativeAttachments";

export class VIMPManagersFactory implements IManagersFactory {
  public createNetManager(): VIMPNetManager {
    return new VIMPNetManager();
  }

  public createBlipsManager(): VIMPBlipsManager {
    return new VIMPBlipsManager();
  }

  public createColshapesManager(): VIMPColshapesManager {
    return new VIMPColshapesManager();
  }

  public createMarkersManager(): VIMPMarkersManager {
    return new VIMPMarkersManager();
  }

  public createObjectsManager(): VIMPObjectsManager {
    return new VIMPObjectsManager();
  }

  public createPedsManager(): VIMPPedsManager {
    return new VIMPPedsManager();
  }

  public createPlayersManager(net: VIMPNetManager): VIMPPlayersManager {
    return new VIMPPlayersManager(net);
  }

  public createUtilsManager(): VIMPUtilsManager {
    return new VIMPUtilsManager();
  }

  public createVehiclesManager(): VIMPVehiclesManager {
    return new VIMPVehiclesManager();
  }

  public createWorldManager(): VIMPWorldManager {
    return new VIMPWorldManager();
  }

  public createCapabilities(): IServerCapabilities {
    return Object.freeze({
      // Builds with dynamic peds pick a controller client and report its changes.
      peds: Object.freeze({
        dynamic: vimpSupportsDynamicPeds(),
        controller: vimpSupportsDynamicPeds(),
        controllerChange: vimpSupportsDynamicPeds(),
      }),
      // Part damage and freeze are server vehicle state on runtimes with them.
      vehicles: Object.freeze({
        get partDamage(): boolean {
          return vimp.supportsVehicleDamageParts === true;
        },
        get freeze(): boolean {
          return vimp.supportsVehicleFreeze === true;
        },
      }),
      // Freeze and collision are server properties of the player on runtimes with them.
      players: Object.freeze({
        get freeze(): boolean {
          return vimp.supportsEntityPhysics === true;
        },
        get collision(): boolean {
          return vimp.supportsEntityPhysics === true;
        },
        get collisionWithPlayers(): boolean {
          return vimp.supportsEntityPhysics === true;
        },
        // Only the server combat API blocks damage on VIMP; without it `setInvincible` throws.
        get invincible(): boolean {
          return getVIMPCombatCapabilities()?.invincible === true;
        },
      }),
      get combat(): IServerCombatCapabilities | null {
        return getVIMPCombatCapabilities();
      },
    });
  }

  public createLifecycle(): IServerLifecycle {
    return createServerLifecycle(() => vimp.markReady());
  }

  public createCommands(): IServerCommands {
    return createServerCommands();
  }

  public createNativeAttachments(): VIMPNativeAttachments {
    return new VIMPNativeAttachments();
  }
}
