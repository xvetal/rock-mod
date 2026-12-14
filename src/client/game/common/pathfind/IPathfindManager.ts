import { type IVector3D } from "@shared/common/utils";

export interface IStreetNameHash {
  streetName: number;
  crossingRoad: number;
}

/** GPS route slot: the player's map waypoint, the blip with a route, or the script custom route. */
export type GpsRouteType = "waypoint" | "blip" | "custom";

export interface IGpsRouteSampleOptions {
  /** Smallest step between samples, metres. */
  minStep: number;
  /** Upper bound of returned points; the first and last are always kept. */
  maxPoints: number;
  /** Start at the player instead of the road node the route leaves from (see `getPointAlongGpsRoute`). */
  fromPlayer?: boolean;
}

export interface IPathfindManager {
  getStreetNameAtCoord(position: IVector3D): IStreetNameHash;
  /**
   * Point `distance` metres along the GPS route; null when there is no route or no point there.
   * `fromPlayer: true` measures from the player and loops back to a passed node while moving.
   */
  getPointAlongGpsRoute(type: GpsRouteType, distance: number, fromPlayer?: boolean): IVector3D | null;
  /** Points along the GPS route by roads, ending at its last node; empty when there is no route. */
  getGpsRoutePoints(type: GpsRouteType, options: IGpsRouteSampleOptions): IVector3D[];
  /** The blip route (SET_BLIP_ROUTE) is built and its length in metres; length is 0 while unknown. */
  getGpsBlipRoute(): { isFound: boolean; length: number };
}
