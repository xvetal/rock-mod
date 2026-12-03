import {
  type IRaycastIgnoreEntity,
  type IRaycastResult,
  type IRaycastingManager,
  type TIgnoreEntityType,
} from "../../common/raycasting/IRaycastingManager";
import { VIMPNativeCallerManager } from "../native/VIMPNativeCallerManager";
import { Vector3D, type IVector3D } from "../../../../shared/common/utils";

/**
 * The blocking probe: its result is ready as soon as the call returns. The async variant
 * (0x7EE9F5D83DD4F90E) is still pending on the same frame and reports `hit: false`, while
 * `testPointToPoint` is synchronous by contract and reads the result right away.
 */
const START_EXPENSIVE_SYNCHRONOUS_SHAPE_TEST_LOS_PROBE = "0x377906D8A31E5586";
const GET_SHAPE_TEST_RESULT = "0x3D87450E15D98694";
const DEFAULT_TRACE_FLAG = 7;
/** Intersect with everything when the caller gives no flags, as RAGE does. */
const DEFAULT_INTERSECT_FLAGS = -1;
/** The probe takes one entity to ignore; extra excludes are skipped by re-casting past them. */
const MAX_EXCLUDE_RECASTS = 8;
const RECAST_STEP = 0.01;

type ShapeTestResultTuple = [
  number,
  boolean | number,
  IVector3D | [number, number, number],
  IVector3D | [number, number, number],
  number,
];

export class VIMPRaycastingManager implements IRaycastingManager {
  private readonly _native = new VIMPNativeCallerManager();

  public testPointToPoint(
    startPos: IVector3D,
    endPos: IVector3D,
    ignoreEntity?: TIgnoreEntityType,
    flags?: number | number[],
  ): IRaycastResult | null {
    const intersectFlags = this._resolveFlags(flags);
    const excluded = this._resolveIgnoreHandles(ignoreEntity);
    const direction = new Vector3D(endPos.x - startPos.x, endPos.y - startPos.y, endPos.z - startPos.z);
    const length = Math.hypot(direction.x, direction.y, direction.z);

    let from: IVector3D = startPos;
    let ignoreHandle = excluded[0] ?? 0;
    for (let attempt = 0; attempt <= MAX_EXCLUDE_RECASTS; attempt++) {
      const result = this._probe(from, endPos, intersectFlags, ignoreHandle);
      if (!result || !excluded.includes(result.entityHandle) || result.entityHandle === 0 || length === 0) {
        return result;
      }
      ignoreHandle = result.entityHandle;
      const step = RECAST_STEP / length;
      from = new Vector3D(
        result.position.x + direction.x * step,
        result.position.y + direction.y * step,
        result.position.z + direction.z * step,
      );
    }
    return null;
  }

  private _probe(from: IVector3D, to: IVector3D, flags: number, ignoreHandle: number): IRaycastResult | null {
    const shapeTestHandle = this._native.callNative(
      START_EXPENSIVE_SYNCHRONOUS_SHAPE_TEST_LOS_PROBE,
      from.x,
      from.y,
      from.z,
      to.x,
      to.y,
      to.z,
      flags,
      ignoreHandle,
      DEFAULT_TRACE_FLAG,
    ) as number;

    const result = this._native.callNative(GET_SHAPE_TEST_RESULT, shapeTestHandle) as ShapeTestResultTuple;

    const [, hit, position, surfaceNormal, entityHandle] = result;
    if (!hit) {
      return null;
    }

    return {
      entityHandle,
      position: this._toVector3D(position),
      surfaceNormal: this._toVector3D(surfaceNormal),
    };
  }

  private _resolveFlags(flags?: number | number[]): number {
    if (Array.isArray(flags)) {
      return flags.length > 0 ? flags.reduce((acc, flag) => acc | flag, 0) : DEFAULT_INTERSECT_FLAGS;
    }

    return flags ?? DEFAULT_INTERSECT_FLAGS;
  }

  private _resolveIgnoreHandles(ignoreEntity?: TIgnoreEntityType): number[] {
    if (!ignoreEntity) {
      return [];
    }

    const entities = Array.isArray(ignoreEntity) ? ignoreEntity : [ignoreEntity];
    return entities.filter((entity) => this._isIgnoreEntity(entity) && entity.handle !== 0).map((e) => e.handle);
  }

  private _isIgnoreEntity(entity: IRaycastIgnoreEntity | undefined): entity is IRaycastIgnoreEntity {
    return typeof entity?.handle === "number";
  }

  private _toVector3D(value: IVector3D | [number, number, number]): Vector3D {
    if (Array.isArray(value)) {
      return new Vector3D(value[0] ?? 0, value[1] ?? 0, value[2] ?? 0);
    }

    return new Vector3D(value.x, value.y, value.z);
  }
}
