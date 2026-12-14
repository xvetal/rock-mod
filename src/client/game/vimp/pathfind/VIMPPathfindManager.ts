/// <reference types="@vimp-mp/types/client" />

import {
  type GpsRouteType,
  type IGpsRouteSampleOptions,
  type IPathfindManager,
  type IStreetNameHash,
} from "../../common/pathfind/IPathfindManager";
import {
  gpsRouteDistance,
  gpsRouteTypeIndex,
  sampleGpsRoute,
  toRoutePoint,
} from "../../common/pathfind/sampleGpsRoute";
import { createRouteNativeWarning } from "../../common/pathfind/routeNativeWarning";
import { type IVector3D } from "@shared/common/utils";

/**
 * `IPathfindManager` on VIMP. Natives answer `{ return, <outs> }` with lowercase out names,
 * renamed here to the interface fields.
 */
export class VIMPPathfindManager implements IPathfindManager {
  private readonly _warnNativeFailure = createRouteNativeWarning("VIMPPathfindManager");

  public getStreetNameAtCoord(position: IVector3D): IStreetNameHash {
    const result = vimp.natives.pathfind.getStreetNameAtCoord(position.x, position.y, position.z);
    return {
      streetName: result.streetname,
      crossingRoad: result.crossingroad,
    };
  }

  /** The generated wrapper tags the distance as Float, so whole numbers need no nudge. */
  public getPointAlongGpsRoute(type: GpsRouteType, distance: number, fromPlayer = true): IVector3D | null {
    try {
      const raw = vimp.natives.pathfind.getPosAlongGpsTypeRoute(
        fromPlayer,
        gpsRouteDistance(distance),
        gpsRouteTypeIndex(type),
      );
      return raw?.return ? toRoutePoint(raw.result) : null;
    } catch (error) {
      this._warnNativeFailure("getPointAlongGpsRoute", error);
      return null;
    }
  }

  public getGpsRoutePoints(type: GpsRouteType, options: IGpsRouteSampleOptions): IVector3D[] {
    return sampleGpsRoute(this, type, options);
  }

  public getGpsBlipRoute(): { isFound: boolean; length: number } {
    try {
      const isFound = Boolean(vimp.natives.pathfind.getGpsBlipRouteFound());
      const length = isFound ? Number(vimp.natives.pathfind.getGpsBlipRouteLength()) : 0;
      return { isFound, length: Number.isFinite(length) && length > 0 ? length : 0 };
    } catch (error) {
      this._warnNativeFailure("getGpsBlipRoute", error);
      return { isFound: false, length: 0 };
    }
  }
}
