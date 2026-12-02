import {
  type IAreaBlipCreateOptions,
  type IBlipsManager,
  type IBlipCreateOptions,
  type IEntityBlipCreateOptions,
  type IRadiusBlipCreateOptions,
} from "../../common/blip/IBlipsManager";
import { type IBlip } from "../../common/blip/IBlip";
import { type IHandleBlip } from "../../common/blip/IHandleBlip";
import { RockSandboxWorldObjectsManager } from "../worldObject/RockSandboxWorldObjectsManager";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxBlipsManager extends RockSandboxWorldObjectsManager<IBlip> implements IBlipsManager {
  public create(_options: IBlipCreateOptions): IBlip {
    return rockSandboxNotImplemented("client", "RockSandboxBlipsManager.create");
  }

  public createRadius(_options: IRadiusBlipCreateOptions): IHandleBlip {
    return rockSandboxNotImplemented("client", "RockSandboxBlipsManager.createRadius");
  }

  public createArea(_options: IAreaBlipCreateOptions): IHandleBlip {
    return rockSandboxNotImplemented("client", "RockSandboxBlipsManager.createArea");
  }

  public createForEntity(_options: IEntityBlipCreateOptions): IHandleBlip {
    return rockSandboxNotImplemented("client", "RockSandboxBlipsManager.createForEntity");
  }
}
