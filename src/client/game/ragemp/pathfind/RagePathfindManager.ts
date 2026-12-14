import {
  type GpsRouteType,
  type IGpsRouteSampleOptions,
  type IPathfindManager,
  type IStreetNameHash,
} from "@RockMod/client/game";
import {
  gpsRouteDistance,
  gpsRouteTypeIndex,
  sampleGpsRoute,
  toRoutePoint,
} from "@RockMod/client/game/common/pathfind/sampleGpsRoute";
import { createRouteNativeWarning } from "@RockMod/client/game/common/pathfind/routeNativeWarning";
import { type IVector3D } from "@shared/common/utils";

type PosAlongRoute = (p1: number, distance: number, routeType: number) => unknown;

/** RageMP builds keep the GET_POS_ALONG_GPS_TYPE_ROUTE wrapper under different namespaces. */
const POS_ALONG_ROUTE_NAMESPACES = ["pathfind", "hud", "ui"] as const;

/** The wrapper declares the float distance as int; an int with the float's bits reaches the native intact. */
function floatBitsAsInt(value: number): number {
  return new Int32Array(new Float32Array([value]).buffer)[0] ?? 0;
}

/** Wrapper answers differ by build: `{ result, p0 }`, `{ return, result }`, `[found, x, y, z]` or `[found, vector]`. */
function readRoutePoint(raw: unknown): IVector3D | null {
  if (raw === null || typeof raw !== "object") return null;
  if (Array.isArray(raw)) {
    if (raw[0] === false || raw[0] === 0) return null;
    if (typeof raw[1] === "number") return toRoutePoint(raw.slice(1));
    return Array.isArray(raw[1]) ? toRoutePoint(raw[1]) : readRoutePoint(raw[1]);
  }
  const shape = raw as Record<string, unknown>;
  if (shape["p0"] !== undefined) return shape["result"] ? toRoutePoint(shape["p0"]) : null;
  if ("return" in shape) return shape["return"] ? toRoutePoint(shape["result"]) : null;
  if (typeof shape["x"] === "number") return toRoutePoint(shape);
  if (shape["result"] !== undefined) return shape["result"] === false ? null : readRoutePoint(shape["result"]);
  return null;
}

export class RagePathfindManager implements IPathfindManager {
  private _posAlongRoute: PosAlongRoute | null | undefined;

  private readonly _warnNativeFailure = createRouteNativeWarning("RagePathfindManager");

  public getStreetNameAtCoord(position: IVector3D): IStreetNameHash {
    return mp.game.pathfind.getStreetNameAtCoord(position.x, position.y, position.z);
  }

  /** The out-vector native needs the named wrapper; it takes BOOL p1 only as a number. */
  public getPointAlongGpsRoute(type: GpsRouteType, distance: number, fromPlayer = true): IVector3D | null {
    const wrapper = this._getPosAlongRoute();
    if (!wrapper) return null;
    try {
      return readRoutePoint(
        wrapper(fromPlayer ? 1 : 0, floatBitsAsInt(gpsRouteDistance(distance)), gpsRouteTypeIndex(type)),
      );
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
      const isFound = Boolean(mp.game.pathfind.getGpsBlipRouteFound());
      const length = isFound ? Number(mp.game.pathfind.getGpsBlipRouteLength()) : 0;
      return { isFound, length: Number.isFinite(length) && length > 0 ? length : 0 };
    } catch (error) {
      this._warnNativeFailure("getGpsBlipRoute", error);
      return { isFound: false, length: 0 };
    }
  }

  private _getPosAlongRoute(): PosAlongRoute | null {
    if (this._posAlongRoute !== undefined) return this._posAlongRoute;
    const game = mp.game as unknown as Record<string, Record<string, unknown> | undefined>;
    for (const namespace of POS_ALONG_ROUTE_NAMESPACES) {
      const scope = game[namespace];
      const fn = scope?.["getPosAlongGpsTypeRoute"];
      if (scope && typeof fn === "function") {
        this._posAlongRoute = (p1, distance, routeType): unknown =>
          (fn as PosAlongRoute).call(scope, p1, distance, routeType);
        return this._posAlongRoute;
      }
    }
    this._posAlongRoute = null;
    return null;
  }
}
