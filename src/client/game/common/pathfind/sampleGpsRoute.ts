import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type GpsRouteType, type IGpsRouteSampleOptions, type IPathfindManager } from "./IPathfindManager";

/** Sample cap for a route of unknown length: ~15 km at a 15 m step. */
const MAX_ROUTE_SAMPLES = 1000;
/** Past the end the native repeats the last point; a repeat run this long (m) ends the route. */
const ROUTE_END_REPEAT_DISTANCE = 300;
/** Samples closer than this (m) fall on the same road node. */
const SAME_NODE_DISTANCE = 0.5;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function downsample<T>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return points;
  const stride = (points.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, i) => points[Math.round(i * stride)] as T);
}

/** Walks a GPS route point by point; the blip route has a known length, so its step fits `maxPoints`. */
export function sampleGpsRoute(
  pathfind: IPathfindManager,
  type: GpsRouteType,
  { minStep, maxPoints, fromPlayer = true }: IGpsRouteSampleOptions,
): IVector3D[] {
  if (!(minStep > 0) || !(maxPoints >= 2)) return [];

  let step = minStep;
  let maxSamples = MAX_ROUTE_SAMPLES;
  if (type === "blip") {
    const route = pathfind.getGpsBlipRoute();
    if (!route.isFound) return [];
    if (route.length > 0) {
      step = Math.max(minStep, route.length / (maxPoints - 1));
      maxSamples = Math.ceil(route.length / step) + 1;
    }
  }

  const points: IVector3D[] = [];
  let repeated = 0;
  for (let i = 0; i < maxSamples; i++) {
    const point = pathfind.getPointAlongGpsRoute(type, i * step, fromPlayer);
    if (!point) break;
    const last = points[points.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < SAME_NODE_DISTANCE) {
      if (++repeated * step >= ROUTE_END_REPEAT_DISTANCE) break;
      continue;
    }
    repeated = 0;
    points.push(point);
  }
  return downsample(points, maxPoints);
}

/** Exactly 0 makes the native return the route end (the waypoint), not its start. */
export function gpsRouteDistance(distance: number): number {
  return Math.max(distance, 0.001);
}

/** Native route type: 0 waypoint, 1 blip route slot, 2 script custom route. */
export function gpsRouteTypeIndex(type: GpsRouteType): number {
  return type === "waypoint" ? 0 : type === "blip" ? 1 : 2;
}

/** Route point from a vector object or `[x, y, z]`; the origin means "not found". */
export function toRoutePoint(raw: unknown): IVector3D | null {
  if (raw === null || typeof raw !== "object") return null;
  const [x, y, z] = Array.isArray(raw)
    ? (raw as unknown[])
    : [(raw as IVector3D).x, (raw as IVector3D).y, (raw as IVector3D).z];
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null;
  if (x === 0 && y === 0) return null;
  return new Vector3D(x, y, isFiniteNumber(z) ? z : 0);
}
