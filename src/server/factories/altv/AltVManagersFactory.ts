import { type IServerLifecycle, createServerLifecycle } from "../../lifecycle";
import { createServerCommands, type IServerCommands } from "../../commands";
import { type IManagersFactory } from "../common/IManagersFactory";
import { type IServerCapabilities } from "../../capabilities/ICapabilities";
import { AltVNetManager } from "../../net/altv/AltVNetManager";
import { AltVBlipsManager } from "../../entities/altv/blip/AltVBlipsManager";
import { AltVColshapesManager } from "../../entities/altv/colshape/AltVColshapesManager";
import { AltVMarkersManager } from "../../entities/altv/marker/AltVMarkersManager";
import { AltVObjectsManager } from "../../entities/altv/object/AltVObjectsManager";
import { AltVPedsManager } from "../../entities/altv/ped/AltVPedsManager";
import { AltVPlayersManager } from "../../entities/altv/player/AltVPlayersManager";
import { AltVUtilsManager } from "../../utils/altv/AltVUtilsManager";
import { AltVVehiclesManager } from "../../entities/altv/vehicle/AltVVehiclesManager";
import { AltVWorldManager } from "../../world/altv/AltVWorldManager";

export class AltVManagersFactory implements IManagersFactory {
  public createNetManager(): AltVNetManager {
    return new AltVNetManager();
  }

  public createBlipsManager(): AltVBlipsManager {
    return new AltVBlipsManager();
  }

  public createColshapesManager(): AltVColshapesManager {
    return new AltVColshapesManager();
  }

  public createMarkersManager(): AltVMarkersManager {
    return new AltVMarkersManager();
  }

  public createObjectsManager(): AltVObjectsManager {
    return new AltVObjectsManager();
  }

  public createPedsManager(): AltVPedsManager {
    return new AltVPedsManager();
  }

  public createPlayersManager(): AltVPlayersManager {
    return new AltVPlayersManager();
  }

  public createUtilsManager(): AltVUtilsManager {
    return new AltVUtilsManager();
  }

  public createVehiclesManager(): AltVVehiclesManager {
    return new AltVVehiclesManager();
  }

  public createWorldManager(): AltVWorldManager {
    return new AltVWorldManager();
  }

  public createCapabilities(): IServerCapabilities {
    return Object.freeze({
      peds: Object.freeze({ dynamic: false, controller: true, controllerChange: true }),
      vehicles: Object.freeze({ partDamage: false, freeze: false }),
      players: Object.freeze({ freeze: true, collision: true, collisionWithPlayers: false, invincible: false }),
      combat: Object.freeze({
        weaponAmmo: true,
        weaponClip: false,
        currentWeapon: true,
        weaponComponents: true,
        healthRecharge: false,
        invincible: false,
        autoRespawn: false,
        damageRequest: false,
        weaponShot: false,
        weaponShotCheck: false,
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
