import { type IServerLifecycle, createServerLifecycle } from "../../lifecycle";
import { createServerCommands, type IServerCommands } from "../../commands";
import { type IManagersFactory } from "../common/IManagersFactory";
import { type IServerCapabilities } from "../../capabilities/ICapabilities";
import { RageNetManager } from "../../net/ragemp/RageNetManager";
import { RageBlipsManager } from "../../entities/ragemp/blip/RageBlipsManager";
import { RageColshapesManager } from "../../entities/ragemp/colshape/RageColshapesManager";
import { RageMarkersManager } from "../../entities/ragemp/marker/RageMarkersManager";
import { RageObjectsManager } from "../../entities/ragemp/object/RageObjectsManager";
import { RagePedsManager } from "../../entities/ragemp/ped/RagePedsManager";
import { RagePlayersManager } from "../../entities/ragemp/player/RagePlayersManager";
import { RageUtilsManager } from "../../utils/ragemp/RageUtilsManager";
import { RageVehiclesManager } from "../../entities/ragemp/vehicle/RageVehiclesManager";
import { RageWorldManager } from "../../world/ragemp/RageWorldManager";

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

  public createPlayersManager(net: RageNetManager): RagePlayersManager {
    return new RagePlayersManager(net);
  }

  public createUtilsManager(): RageUtilsManager {
    return new RageUtilsManager();
  }

  public createVehiclesManager(): RageVehiclesManager {
    return new RageVehiclesManager();
  }

  public createWorldManager(): RageWorldManager {
    return new RageWorldManager();
  }

  public createCapabilities(): IServerCapabilities {
    return Object.freeze({
      peds: Object.freeze({ dynamic: true, controller: true, controllerChange: false }),
      // Entity variables streamed clients apply and hold.
      vehicles: Object.freeze({ partDamage: true, freeze: true }),
      players: Object.freeze({ freeze: true, collision: true, collisionWithPlayers: true, invincible: true }),
      combat: Object.freeze({
        weaponAmmo: true,
        weaponClip: true,
        currentWeapon: true,
        weaponComponents: true,
        healthRecharge: true,
        invincible: false,
        autoRespawn: false,
        damageRequest: false,
        weaponShot: false,
        weaponShotCheck: false,
        weaponClipReport: true,
      }),
    });
  }

  public createLifecycle(): IServerLifecycle {
    return createServerLifecycle();
  }

  public createCommands(): IServerCommands {
    return createServerCommands();
  }
}
