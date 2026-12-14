import { BaseObjectType } from "@shared/entities";
import { type Camera as VimpCamera } from "@vimp-mp/types/client";
import { type ICamera, type ICameraDofOptions } from "../../common/camera/ICamera";
import { type IVector3D, Vector3D } from "@shared/common/utils";

export class VIMPCamera implements ICamera {
  public constructor(
    private readonly _camera: VimpCamera,
    private readonly _onDestroy: (camera: VIMPCamera) => void = () => {},
  ) {}

  public get id(): number {
    return this._camera.id;
  }

  public get remoteId(): number | null {
    return null;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Camera;
  }

  public get isExists(): boolean {
    return this._camera.isAlive;
  }

  public get handle(): number {
    return this._camera.handle;
  }

  public destroy(): void {
    this._camera.destroy();
    this._onDestroy(this);
  }

  public get isActive(): boolean {
    return this._camera.isActive;
  }

  public setIsActive(value: boolean): void {
    this._camera.setActive(value);
  }

  public get direction(): IVector3D {
    const { x, y, z } = this._camera.direction;
    return new Vector3D(x, y, z);
  }

  public get fov(): number {
    return this._camera.fov;
  }

  public setFov(value: number): void {
    this._camera.setFov(value);
  }

  public pointAtCoord(value: IVector3D): void {
    this._camera.pointAtCoord(value);
  }

  public setPosition(value: Vector3D): void {
    this._camera.setPosition(value);
  }

  public get position(): Vector3D {
    const { x, y, z } = this._camera.position;
    return new Vector3D(x, y, z);
  }

  public get rotation(): IVector3D {
    const { x, y, z } = this._camera.rotation;
    return new Vector3D(x, y, z);
  }

  public setRotation(value: IVector3D): void {
    this._camera.setRotation(value);
  }

  // The VIMP camera wrapper has no DOF, shake or attach methods; the cam natives take its handle.
  public setDof(options: ICameraDofOptions): void {
    const cam = vimp.natives.cam;
    const handle = this._camera.handle;
    if (options.shallow !== undefined) cam.setCamUseShallowDofMode(handle, options.shallow);
    if (options.near !== undefined) cam.setCamNearDof(handle, options.near);
    if (options.far !== undefined) cam.setCamFarDof(handle, options.far);
    if (options.strength !== undefined) cam.setCamDofStrength(handle, options.strength);
  }

  public shake(type: string, amplitude: number): void {
    vimp.natives.cam.shakeCam(this._camera.handle, type, amplitude);
  }

  public stopShaking(immediately: boolean): void {
    vimp.natives.cam.stopCamShaking(this._camera.handle, immediately);
  }

  public attachToEntity(entityHandle: number, offset: IVector3D, isRelative: boolean): void {
    vimp.natives.cam.attachCamToEntity(this._camera.handle, entityHandle, offset.x, offset.y, offset.z, isRelative);
  }

  public detach(): void {
    vimp.natives.cam.detachCam(this._camera.handle);
  }
}
