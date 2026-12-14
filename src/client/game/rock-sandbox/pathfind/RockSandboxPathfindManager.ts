import {
  type GpsRouteType,
  type IGpsRouteSampleOptions,
  type IPathfindManager,
  type IStreetNameHash,
} from "../../common/pathfind/IPathfindManager";
import { type IVector3D } from "../../../../shared/common/utils";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxPathfindManager implements IPathfindManager {
  public getStreetNameAtCoord(_position: IVector3D): IStreetNameHash {
    return rockSandboxNotImplemented("client", "RockSandboxPathfindManager.getStreetNameAtCoord");
  }

  public getPointAlongGpsRoute(_type: GpsRouteType, _distance: number, _fromPlayer?: boolean): IVector3D | null {
    return rockSandboxNotImplemented("client", "RockSandboxPathfindManager.getPointAlongGpsRoute");
  }

  public getGpsRoutePoints(_type: GpsRouteType, _options: IGpsRouteSampleOptions): IVector3D[] {
    return rockSandboxNotImplemented("client", "RockSandboxPathfindManager.getGpsRoutePoints");
  }

  public getGpsBlipRoute(): { isFound: boolean; length: number } {
    return rockSandboxNotImplemented("client", "RockSandboxPathfindManager.getGpsBlipRoute");
  }
}
