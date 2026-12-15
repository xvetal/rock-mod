import { type IServerLifecycle, createServerLifecycle } from "../../lifecycle";
import { createServerCommands, type IServerCommands } from "../../commands";
import { getRockSandbox } from "../../internal/getRockSandbox";
import { type IManagersFactory } from "../common/IManagersFactory";
import { type IServerCapabilities } from "../../capabilities/ICapabilities";
import { type INetManager } from "../../net/common/INetManager";
import { RockSandboxNetManager } from "../../net/rock-sandbox/RockSandboxNetManager";
import { RockSandboxBlipsManager } from "../../entities/rock-sandbox/blip/RockSandboxBlipsManager";
import { RockSandboxColshapesManager } from "../../entities/rock-sandbox/colshape/RockSandboxColshapesManager";
import { RockSandboxMarkersManager } from "../../entities/rock-sandbox/marker/RockSandboxMarkersManager";
import { RockSandboxObjectsManager } from "../../entities/rock-sandbox/object/RockSandboxObjectsManager";
import { RockSandboxPedsManager } from "../../entities/rock-sandbox/ped/RockSandboxPedsManager";
import { RockSandboxPlayersManager } from "../../entities/rock-sandbox/player/RockSandboxPlayersManager";
import { RockSandboxUtilsManager } from "../../utils/rock-sandbox/RockSandboxUtilsManager";
import { RockSandboxVehiclesManager } from "../../entities/rock-sandbox/vehicle/RockSandboxVehiclesManager";
import { RockSandboxWorldManager } from "../../world/rock-sandbox/RockSandboxWorldManager";
import { type RockModSandboxOptions } from "../../RockMod";

// Same as the other platforms: the mod drives the clock and respawns.
const SANDBOX_DEFAULTS: Required<RockModSandboxOptions> = {
  timeMode: "external",
  weather: "clear",
  autoRespawn: false,
};

export class RockSandboxManagersFactory implements IManagersFactory {
  public constructor(options: RockModSandboxOptions = {}) {
    const runtime = getRockSandbox();
    const { timeMode, weather, autoRespawn } = { ...SANDBOX_DEFAULTS, ...options };
    runtime.world.setTimeMode(timeMode);
    runtime.world.setWeather(weather);
    runtime.on("playerConnected", (player) => player.setAutoRespawn(autoRespawn));
  }

  public createNetManager(): RockSandboxNetManager {
    return new RockSandboxNetManager();
  }

  public createBlipsManager(): RockSandboxBlipsManager {
    return new RockSandboxBlipsManager();
  }

  public createColshapesManager(): RockSandboxColshapesManager {
    return new RockSandboxColshapesManager();
  }

  public createMarkersManager(): RockSandboxMarkersManager {
    return new RockSandboxMarkersManager();
  }

  public createObjectsManager(): RockSandboxObjectsManager {
    return new RockSandboxObjectsManager();
  }

  public createPedsManager(): RockSandboxPedsManager {
    return new RockSandboxPedsManager();
  }

  public createPlayersManager(_net: INetManager): RockSandboxPlayersManager {
    return new RockSandboxPlayersManager();
  }

  public createUtilsManager(): RockSandboxUtilsManager {
    return new RockSandboxUtilsManager();
  }

  public createVehiclesManager(): RockSandboxVehiclesManager {
    return new RockSandboxVehiclesManager();
  }

  public createWorldManager(): RockSandboxWorldManager {
    return new RockSandboxWorldManager();
  }

  public createCapabilities(): IServerCapabilities {
    return Object.freeze({
      peds: Object.freeze({ dynamic: false, controller: false, controllerChange: false }),
      vehicles: Object.freeze({ partDamage: false, freeze: false }),
      players: Object.freeze({ freeze: true, collision: true, collisionWithPlayers: true, invincible: true }),
      combat: Object.freeze({
        weaponAmmo: true,
        weaponClip: false,
        currentWeapon: false,
        weaponComponents: false,
        healthRecharge: false,
        invincible: true,
        autoRespawn: true,
        damageRequest: false,
        weaponShot: true,
        weaponShotCheck: false,
      }),
    });
  }

  public createLifecycle(): IServerLifecycle {
    return createServerLifecycle(
      () => getRockSandbox().markReady(),
      // RockSandbox awaits the promise each `serverStopping` handler returns.
      (handler) => getRockSandbox().on("serverStopping", handler),
    );
  }

  public createCommands(): IServerCommands {
    // RockSandbox numbers its queued commands and publishes how far it applied them.
    return createServerCommands({
      queued: () => getRockSandbox().queuedCommands(),
      applied: () => getRockSandbox().appliedCommands(),
    });
  }
}
