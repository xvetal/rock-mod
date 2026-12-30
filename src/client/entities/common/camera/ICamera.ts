import type { IBaseObject, IWorldObjectOptions } from "@RockMod/client/entities";
import { type IVector3D, type Vector3D } from "@shared/common/utils";

export interface ICameraOptions extends IWorldObjectOptions {}

/** Depth of field of a scripted camera; omitted fields stay unchanged. */
export interface ICameraDofOptions {
  shallow?: boolean;
  near?: number;
  far?: number;
  strength?: number;
}

export interface ICamera extends IBaseObject {
  get isActive(): boolean;
  setIsActive(value: boolean): void;
  get direction(): IVector3D;
  get fov(): number;
  setFov(value: number): void;
  /** RockSandbox: isolate a local ped by ID while rendering this camera. Null restores the scene. */
  readonly setStudioSubject?: (localPedId: number | null) => void;
  pointAtCoord(value: IVector3D): void;
  setPosition(value: Vector3D): void;
  get position(): Vector3D;
  get rotation(): IVector3D;
  setRotation(value: IVector3D): void;
  /** Needs `game.camera.useHiDofThisFrame()` every frame to take effect. */
  setDof(options: ICameraDofOptions): void;
  shake(type: string, amplitude: number): void;
  stopShaking(immediately: boolean): void;
  attachToEntity(entityHandle: number, offset: IVector3D, isRelative: boolean): void;
  detach(): void;
}
