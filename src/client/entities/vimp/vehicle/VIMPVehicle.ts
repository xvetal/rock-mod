import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
/* eslint-disable @typescript-eslint/no-unused-vars */
import { type Vehicle as VimpVehicle } from "@vimp-mp/types/client";
import { BaseObjectType } from "@shared/entities";
import { type IRGB, type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBaseObject } from "../../common/baseObject/IBaseObject";
import { type ILightState, type IVehicle, type IVehicleExplodeOptions } from "../../common/vehicle/IVehicle";
import {
  VEHICLE_INDICATOR_MODES,
  VEHICLE_STATE_META,
  indicatorModeFromLights,
} from "@shared/internal/vehicleStateMeta";
import { type VIMPVehicleTuningSync } from "./VIMPVehicleTuningSync";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { VIMPEntityDimensionState, vimpLocalDimension } from "../dimension/VIMPLocalDimension";

export type IVIMPNativeVehicle = VimpVehicle;

type VimpVehicleHandling = Pick<VimpVehicle, "getHandling" | "setHandling"> & { resetHandling(): void };

type VimpVehicleWithNumberPlateType = VimpVehicle & {
  setNumberPlateType(index: number): void;
};

/** Clients that apply server vehicle tuning themselves (protocol 50). */
export function vimpSupportsVehicleTuning(): boolean {
  return vimp.supportsVehicleTuning === true;
}

export class VIMPVehicle implements IVehicle {
  private static readonly _noModKit = 65535;

  public get indicatorMode(): VehicleIndicatorMode {
    if (vimpSupportsVehicleTuning()) return indicatorModeFromLights(this._vimpVehicle.tuning?.indicatorLights ?? 0);
    // TODO(remove): meta path for clients without vehicle tuning.
    const mode = this.getSyncedMeta(VEHICLE_STATE_META.indicatorMode) as VehicleIndicatorMode | undefined;
    return mode !== undefined && VEHICLE_INDICATOR_MODES.includes(mode) ? mode : "off";
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  private _destroyed = false;

  private readonly _dimensionState: VIMPEntityDimensionState | null = null;

  public constructor(
    private readonly _vimpVehicle: IVIMPNativeVehicle,
    private readonly _onDestroy: (vehicle: VIMPVehicle) => void = () => {},
    private readonly _tuning?: VIMPVehicleTuningSync,
  ) {
    // Server entities are filtered by the server streamer; only client-created ones follow the local dimension.
    if (!_vimpVehicle.isRemote) {
      this._dimensionState = new VIMPEntityDimensionState(_vimpVehicle);
      vimpLocalDimension.add(this);
    }
  }

  public get id(): number {
    return this._vimpVehicle.id;
  }

  public get remoteId(): number | null {
    return this._vimpVehicle.remoteId;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Vehicle;
  }

  public get isExists(): boolean {
    if (this._destroyed) return false;
    if (this._vimpVehicle.isRemote) return this._getRemoteVehicleExists();
    return this._vimpVehicle.isExists;
  }

  public get handle(): number {
    return this._normalizeHandle(this._vimpVehicle.handle);
  }

  public destroy(): void {
    if (this._destroyed) return;
    if (this._vimpVehicle.isRemote) {
      reportUnsupportedOnce(
        `destroy:vehicle:${this.remoteId}`,
        `VIMPVehicle.destroy(): vehicle ${this.remoteId} is server-owned and stays in the world; destroy it on the server.`,
      );
      return;
    }
    this._destroyed = true;
    vimpLocalDimension.delete(this);
    this._vimpVehicle.destroy();
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    const handle = this._streamedHandle();
    const { x, y, z } = handle ? vimp.natives.entity.getEntityCoords(handle, true) : this._vimpVehicle.position;
    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._vimpVehicle.dimension;
  }

  public setPosition(value: IVector3D): void {
    this._vimpVehicle.setPosition(value);
  }

  public setDimension(value: number): void {
    this._vimpVehicle.setDimension(value);
    vimpLocalDimension.refresh(this);
  }

  public setCoords(
    xPos: number,
    yPos: number,
    zPos: number,
    xAxis: boolean,
    yAxis: boolean,
    zAxis: boolean,
    clearArea: boolean,
  ): void {
    this._vimpVehicle.setCoords(xPos, yPos, zPos, xAxis, yAxis, zAxis, clearArea);
  }

  public get model(): number {
    return this._vimpVehicle.model;
  }

  public get heading(): number {
    const handle = this._streamedHandle();
    return handle ? vimp.natives.entity.getEntityHeading(handle) : this._vimpVehicle.heading;
  }

  public setHeading(heading: number): void {
    this._vimpVehicle.setHeading(heading);
  }

  /** A client-created vehicle is recreated with the new model under the same id; a server one changes on the server. */
  public setModel(value: string): void {
    if (this._vimpVehicle.isRemote) {
      reportUnsupportedOnce(
        `setModel:vehicle:${this.remoteId}`,
        `VIMPVehicle.setModel("${value}"): vehicle ${this.remoteId} is server-owned; change its model on the server.`,
      );
      return;
    }
    const model = vimp.natives.misc.getHashKey(value) >>> 0;
    this._vimpVehicle.setModel(model);
    if (this._vimpVehicle.model >>> 0 !== model) {
      throw new Error(`VIMPVehicle.setModel("${value}"): this VIMP build cannot change the model of a vehicle.`);
    }
    this._dimensionState?.reapply();
  }

  public get rotation(): Vector3D {
    const handle = this._streamedHandle();
    if (handle) {
      const { x, y, z } = vimp.natives.entity.getEntityRotation(handle, 2);
      return new Vector3D(x, y, z);
    }
    // The game reports angles in -180..180; VIMP keeps 0..360, so the value would jump on stream-in.
    const { x, y, z } = this._vimpVehicle.rotation;
    return new Vector3D(x, y, z > 180 ? z - 360 : z);
  }

  public get forwardVector(): Vector3D {
    const handle = this._streamedHandle();
    const { x, y, z } = handle ? vimp.natives.entity.getEntityForwardVector(handle) : this._vimpVehicle.forwardVector;
    return new Vector3D(x, y, z);
  }

  public setRotation(value: IVector3D): void {
    this._vimpVehicle.setRotation(value);
  }

  public freezePosition(freeze: boolean): void {
    if (this._dimensionState) this._dimensionState.freezePosition(freeze);
    else this._vimpVehicle.freezePosition(freeze);
  }

  public setCollision(collision: boolean, keepPhysics: boolean): void {
    if (this._dimensionState) this._dimensionState.setCollision(collision, keepPhysics);
    else this._vimpVehicle.setCollision(collision, keepPhysics);
  }

  public setInvincible(invincible: boolean): void {
    this._vimpVehicle.setInvincible(invincible);
  }

  public setVisible(visible: boolean): void {
    if (this._dimensionState) this._dimensionState.setVisible(visible);
    else this._vimpVehicle.setVisible(visible);
  }

  public setAlpha(alpha: number): void {
    this._vimpVehicle.setAlpha(alpha);
  }

  public get alpha(): number {
    return this._vimpVehicle.alpha;
  }

  public resetAlpha(): void {
    this._vimpVehicle.resetAlpha();
  }

  /** Hides or shows a client-created entity when the local player changes dimension. */
  public applyDimensionVisibility(seen: boolean): void {
    this._dimensionState?.apply(seen);
  }

  public getOffsetFromInWorldCoords(offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this._vimpVehicle.getOffsetFromInWorldCoords(offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public getBoneIndexByName(boneName: string): number {
    return this._vimpVehicle.getBoneIndexByName(boneName);
  }

  public getWorldPositionOfBone(boneIndex: number): IVector3D {
    const { x, y, z } = this._vimpVehicle.getWorldPositionOfBone(boneIndex);
    return new Vector3D(x, y, z);
  }

  public getVariable(name: string): unknown | null {
    const remoteId = this.remoteId;
    if (remoteId === null) return null;

    const value = vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Vehicle, remoteId, name);
    return value === undefined ? null : value;
  }

  public getSyncedMeta(key: string): unknown | undefined {
    const remoteId = this.remoteId;
    if (remoteId === null) return undefined;

    return vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Vehicle, remoteId, key);
  }

  public hasSyncedMeta(key: string): boolean {
    const remoteId = this.remoteId;
    if (remoteId === null) return false;

    return vimp.entities.hasStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Vehicle, remoteId, key);
  }

  public getSyncedMetaKeys(): readonly string[] {
    const remoteId = this.remoteId;
    if (remoteId === null) return [];

    return vimp.entities.getStreamSyncedMetaKeys(vimp.entities.ENTITY_TYPE.Vehicle, remoteId);
  }

  public attachToEntity(
    target: IBaseObject,
    boneIndex: number,
    offset: IVector3D,
    rotation: IVector3D,
    p9: boolean,
    useSoftPinning: boolean,
    collision: boolean,
    isPed: boolean,
    vertexIndex: number,
    fixedRot: boolean,
  ): void {
    this._vimpVehicle.attachToEntity(
      target,
      boneIndex,
      offset,
      rotation,
      p9,
      useSoftPinning,
      collision,
      isPed,
      vertexIndex,
      fixedRot,
    );
  }

  public detach(useDetachVelocity: boolean, collision: boolean): void {
    this._vimpVehicle.detach(useDetachVelocity, collision);
  }

  public getSpeed(): number {
    return this._vimpVehicle.getSpeed();
  }

  public isPlayingAnim(dictionary: string, name: string, taskFlag: number): boolean {
    return this._vimpVehicle.isPlayingAnim(dictionary, name, taskFlag);
  }

  public get bodyHealth(): number {
    return this._vimpVehicle.bodyHealth;
  }

  public get engineHealth(): number {
    return this._vimpVehicle.engineHealth;
  }

  public get numberPlate(): string {
    return this._vimpVehicle.numberPlate;
  }

  public get isDead(): boolean {
    return this._vimpVehicle.isDead;
  }

  public setBodyHealth(value: number): void {
    this._vimpVehicle.setBodyHealth(value);
  }

  public setEngineHealth(value: number): void {
    this._vimpVehicle.setEngineHealth(value);
  }

  public setNumberPlate(value: string): void {
    this._vimpVehicle.setNumberPlate(value);
  }

  public explode(options?: IVehicleExplodeOptions): void {
    this._vimpVehicle.explode(options?.audible ?? true, options?.invisible ?? true);
  }

  public getPedInSeat(seat: number): number {
    return this._vimpVehicle.getPedInSeat(seat);
  }

  public setUndriveable(toggle: boolean): void {
    this._vimpVehicle.setUndriveable(toggle);
  }

  public get maxNumberOfPassengers(): number {
    return this._vimpVehicle.maxNumberOfPassengers;
  }

  public get gear(): number {
    return this._vimpVehicle.gear;
  }

  public get speed(): number {
    return this._vimpVehicle.speed;
  }

  public get isEngineRunning(): boolean {
    return this._vimpVehicle.isEngineRunning;
  }

  public get syncedEngineOn(): boolean {
    if (vimpSupportsVehicleTuning()) return this._vimpVehicle.engineOn;
    // TODO(remove): meta path for clients without vehicle tuning.
    return this.getSyncedMeta(VEHICLE_STATE_META.engineOn) === true;
  }

  /** Game indicator lights; VIMP applies the server-side mode itself, older clients through the tuning sync. */
  public applyIndicatorLights(left: boolean, right: boolean): void {
    const handle = this._streamedHandle();
    if (!handle) return;
    vimp.natives.vehicle.setVehicleIndicatorLights(handle, 1, left);
    vimp.natives.vehicle.setVehicleIndicatorLights(handle, 0, right);
  }

  public setEngineOn(toggle: boolean, instantly: boolean, otherwise: boolean): void {
    this._vimpVehicle.setEngineOn(toggle, instantly, otherwise);
  }

  public get lightsState(): ILightState {
    return this._vimpVehicle.lightsState;
  }

  public get isLocked(): boolean {
    return this._vimpVehicle.isLocked;
  }

  public setIsLocked(value: boolean): void {
    this._vimpVehicle.setIsLocked(value);
  }

  public setCustomPrimaryColour(color: IRGB): void {
    this._vimpVehicle.setCustomPrimaryColour(color);
  }

  public setCustomSecondaryColour(color: IRGB): void {
    this._vimpVehicle.setCustomSecondaryColour(color);
  }

  public get customPrimaryColour(): IRGB {
    return this._vimpVehicle.customPrimaryColour;
  }

  public get customSecondaryColour(): IRGB {
    return this._vimpVehicle.customSecondaryColour;
  }

  public setMod(modType: number, modIndex: number): void {
    this._vimpVehicle.setMod(modType, modIndex);
  }

  public getMod(modType: number): number {
    return this._vimpVehicle.getMod(modType);
  }

  public getNumMods(modType: number): number {
    // Without a mod kit the game reports no mods at all.
    this._ensureModKit();
    return this._vimpVehicle.getNumMods(modType);
  }

  public setNeonLightEnabled(index: number, toggle: boolean): void {
    this._vimpVehicle.setNeonLightEnabled(index, toggle);
  }

  public setNeonLightsColour(color: IRGB): void {
    this._vimpVehicle.setNeonLightsColour(color);
  }

  public setWindowTint(tintType: number): void {
    this._vimpVehicle.setWindowTint(tintType);
  }

  public get windowTint(): number {
    return this._vimpVehicle.windowTint;
  }

  public setWheelType(wheelType: number): void {
    this._vimpVehicle.setWheelType(wheelType);
  }

  public get wheelType(): number {
    return this._vimpVehicle.wheelType;
  }

  public setNumberPlateType(index: number): void {
    (this._vimpVehicle as VimpVehicleWithNumberPlateType).setNumberPlateType(index);
  }

  public get numberPlateType(): number {
    return this._vimpVehicle.numberPlateType;
  }

  public setDoorOpen(doorIndex: number, loose: boolean, openInstantly: boolean): void {
    this._vimpVehicle.setDoorOpen(doorIndex, loose, openInstantly);
  }

  public setDoorShut(doorIndex: number, instantly: boolean): void {
    this._vimpVehicle.setDoorShut(doorIndex, instantly);
  }

  public setDoorBroken(doorIndex: number, deleteDoor: boolean): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleDoorBroken(handle, doorIndex, deleteDoor);
  }

  public setLightsMode(mode: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleLights(handle, mode);
  }

  public setSiren(toggle: boolean): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleSiren(handle, toggle);
  }

  public isExtraEnabled(extraId: number): boolean {
    const handle = this._streamedHandle();
    return handle ? Boolean(vimp.natives.vehicle.isVehicleExtraTurnedOn(handle, extraId)) : false;
  }

  public setExtraEnabled(extraId: number, enabled: boolean): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleExtra(handle, extraId, !enabled);
  }

  public get dirtLevel(): number {
    const handle = this._streamedHandle();
    return handle ? vimp.natives.vehicle.getVehicleDirtLevel(handle) : 0;
  }

  public setDirtLevel(level: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleDirtLevel(handle, level);
  }

  public setTyreBurst(tyreIndex: number, onRim: boolean, damage: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleTyreBurst(handle, tyreIndex, onRim, damage);
  }

  public removeWindow(windowIndex: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.removeVehicleWindow(handle, windowIndex);
  }

  public setEnvEffScale(scale: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleEnveffScale(handle, scale);
  }

  public applyDamage(offset: IVector3D, damage: number, radius: number, focusOnModel: boolean): void {
    const handle = this._streamedHandle();
    if (handle) {
      vimp.natives.vehicle.setVehicleDamage(handle, offset.x, offset.y, offset.z, damage, radius, focusOnModel);
    }
  }

  // Game builds VIMP does not support give false.
  // VIMP always deletes the detached wheel, so `deleteWheel` has no effect here.
  public breakOffWheel(wheelIndex: number, _deleteWheel: boolean): boolean {
    if (!this._streamedHandle()) return false;
    try {
      return this._vimpVehicle.breakOffWheel(wheelIndex);
    } catch {
      return false;
    }
  }

  // Game builds VIMP does not support give false.
  public breakOffBumper(front: boolean): boolean {
    if (!this._streamedHandle()) return false;
    try {
      return this._vimpVehicle.breakOffBumper(front);
    } catch {
      return false;
    }
  }

  public isWheelRemoved(tyre: number): boolean {
    if (!this._streamedHandle()) return false;
    try {
      return this._vimpVehicle.isWheelRemoved(tyre) === true;
    } catch {
      return false;
    }
  }

  public placeOnGround(): boolean {
    const handle = this._streamedHandle();
    return handle ? Boolean(vimp.natives.vehicle.setVehicleOnGroundProperly(handle, 5)) : false;
  }

  public setForwardSpeed(speed: number): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleForwardSpeed(handle, speed);
  }

  public get isAlarmActive(): boolean {
    const handle = this._streamedHandle();
    return handle ? Boolean(vimp.natives.vehicle.isVehicleAlarmActivated(handle)) : false;
  }

  public setAlarm(armed: boolean): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.setVehicleAlarm(handle, armed);
  }

  public startAlarm(): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.startVehicleAlarm(handle);
  }

  public attachTrailer(trailer: IVehicle, snapRadius: number): void {
    const handle = this._streamedHandle();
    if (handle && trailer.handle) vimp.natives.vehicle.attachVehicleToTrailer(handle, trailer.handle, snapRadius);
  }

  public detachTrailer(): void {
    const handle = this._streamedHandle();
    if (handle) vimp.natives.vehicle.detachVehicleFromTrailer(handle);
  }

  public get hasTrailerAttached(): boolean {
    const handle = this._streamedHandle();
    return handle ? Boolean(vimp.natives.vehicle.isVehicleAttachedToTrailer(handle)) : false;
  }

  public attachToTowHook(vehicle: IVehicle, rear: boolean, hookOffset: IVector3D): void {
    const handle = this._streamedHandle();
    if (!handle || !vehicle.handle) return;
    vimp.natives.vehicle.attachVehicleToTowTruck(
      handle,
      vehicle.handle,
      rear,
      hookOffset.x,
      hookOffset.y,
      hookOffset.z,
    );
  }

  public detachFromTowHook(vehicle: IVehicle): void {
    const handle = this._streamedHandle();
    if (handle && vehicle.handle) vimp.natives.vehicle.detachVehicleFromTowTruck(handle, vehicle.handle);
  }

  public get towHookedHandle(): number {
    const handle = this._streamedHandle();
    return handle ? this._normalizeHandle(vimp.natives.vehicle.getEntityAttachedToTowTruck(handle)) : 0;
  }

  /** Per-vehicle CHandlingData in raw game units, as on RAGE; refused by clients without it. */
  public setHandling(field: string, value: number): void {
    this._handlingApi("setHandling").setHandling(field, value);
  }

  public getHandling(field: string): number {
    return this._handlingApi("getHandling").getHandling(field);
  }

  public setEnginePowerMultiplier(value: number): void {
    this._vimpVehicle.setEnginePowerMultiplier(value);
  }

  public setEngineTorqueMultiplier(value: number): void {
    this._vimpVehicle.setEngineTorqueMultiplier(value);
  }

  public modifyTopSpeed(value: number): void {
    this._vimpVehicle.modifyTopSpeed(value);
  }

  public setCheatPowerIncrease(value: number): void {
    this._vimpVehicle.setCheatPowerIncrease(value);
  }

  public toggleMod(modType: number, toggle: boolean): void {
    this._vimpVehicle.toggleMod(modType, toggle);
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this._vimpVehicle.setTyreSmokeColor(r, g, b);
  }

  public setModColor1(paintType: number, color: number, p3: number): void {
    // Like setMod, needs a mod kit; without one the game ignores the paint.
    this._ensureModKit();
    // Applying a paint finish also writes the pearlescent channel.
    const pearlescentColor = this._tuning?.getAppliedPearlescentColor(this) ?? p3;
    this._vimpVehicle.setModColor1(paintType, color, pearlescentColor);
  }

  private _ensureModKit(): void {
    const handle = this.handle;
    if (handle === 0 || !vimp.natives.entity.doesEntityExist(handle)) return;
    if (vimp.natives.vehicle.getVehicleModKit(handle) === VIMPVehicle._noModKit) {
      vimp.natives.vehicle.setVehicleModKit(handle, 0);
    }
  }

  public getModColor1(): { paintType: number; color: number; pearlescentColor: number } {
    const handle = this.handle;
    if (handle === 0 || !vimp.natives.entity.doesEntityExist(handle)) {
      return { paintType: 0, color: 0, pearlescentColor: 0 };
    }

    const result = vimp.natives.vehicle.getVehicleModColor1(handle);
    return { paintType: result.painttype, color: result.color, pearlescentColor: result.pearlescentcolor };
  }

  public setExtraColours(pearlescentColor: number, wheelColor: number): void {
    this._vimpVehicle.setExtraColours(pearlescentColor, wheelColor);
  }

  public getExtraColours(): { pearlescentColor: number; wheelColor: number } {
    const handle = this.handle;
    if (handle === 0 || !vimp.natives.entity.doesEntityExist(handle)) {
      return { pearlescentColor: 0, wheelColor: 0 };
    }

    const colours = vimp.natives.vehicle.getVehicleExtraColours(handle);
    return { pearlescentColor: colours.pearlescentcolor, wheelColor: colours.wheelcolor };
  }

  public setHeadlightColor(colorIndex: number): void {
    this._vimpVehicle.setHeadlightColor(colorIndex);
  }

  // The platform's own setters look up natives the game does not have; the extra colours 6 and 5 are them.
  public setDashboardColor(colorIndex: number): void {
    this._vimpVehicle.setDashboardColor(colorIndex);
    const handle = this.handle;
    if (handle !== 0) vimp.natives.vehicle.setVehicleExtraColour6(handle, colorIndex);
  }

  public setInteriorColor(colorIndex: number): void {
    this._vimpVehicle.setInteriorColor(colorIndex);
    const handle = this.handle;
    if (handle !== 0) vimp.natives.vehicle.setVehicleExtraColour5(handle, colorIndex);
  }

  public isNeonLightEnabled(index: number): boolean {
    const handle = this._streamedHandle();
    return handle !== 0 && vimp.natives.vehicle.getVehicleNeonEnabled(handle, index);
  }

  public getNeonLightsColour(): IRGB {
    const handle = this._streamedHandle();
    if (handle === 0) return { r: 0, g: 0, b: 0 };
    const { r, g, b } = vimp.natives.vehicle.getVehicleNeonColour(handle);
    return { r, g, b };
  }

  public getTyreSmokeColor(): IRGB {
    const handle = this._streamedHandle();
    if (handle === 0) return { r: 0, g: 0, b: 0 };
    const { r, g, b } = vimp.natives.vehicle.getVehicleTyreSmokeColor(handle);
    return { r, g, b };
  }

  public isToggleModOn(modType: number): boolean {
    const handle = this._streamedHandle();
    return handle !== 0 && vimp.natives.vehicle.isToggleModOn(handle, modType);
  }

  public getHeadlightColor(): number {
    const handle = this._streamedHandle();
    return handle === 0 ? 255 : vimp.natives.vehicle.getVehicleXenonLightColorIndex(handle);
  }

  public getDashboardColor(): number {
    const handle = this._streamedHandle();
    return handle === 0 ? 0 : vimp.natives.vehicle.getVehicleExtraColour6(handle).color;
  }

  public getInteriorColor(): number {
    const handle = this._streamedHandle();
    return handle === 0 ? 0 : vimp.natives.vehicle.getVehicleExtraColour5(handle).color;
  }

  public getMaxBraking(): number {
    return this._vimpVehicle.getMaxBraking();
  }

  public getAcceleration(): number {
    return this._vimpVehicle.getAcceleration();
  }

  public getMaxTraction(): number {
    return this._vimpVehicle.getMaxTraction();
  }

  public getModelMaxSpeed(): number {
    return this._vimpVehicle.getModelMaxSpeed();
  }

  /**
   * Game handle while the vehicle is streamed in, otherwise 0. VIMP keeps the spawn coordinates for the
   * vehicle the local player drives, so coordinates are read from the game whenever it is in the world.
   */
  private _streamedHandle(): number {
    if (this._destroyed) return 0;
    const handle = this.handle;
    return handle && vimp.natives.entity.doesEntityExist(handle) ? handle : 0;
  }

  private _normalizeHandle(value: number): number {
    const handle = Number(value);
    return Number.isFinite(handle) && handle > 0 ? Math.trunc(handle) : 0;
  }

  private _getRemoteVehicleExists(): boolean {
    try {
      return this._vimpVehicle.isExists;
    } catch {
      return true;
    }
  }

  /** Clients before the CHandlingData API kept writes in a JS map the game never saw. */
  private _handlingApi(method: string): VimpVehicleHandling {
    const vehicle = this._vimpVehicle as VimpVehicle & Partial<VimpVehicleHandling>;
    if (typeof vehicle.resetHandling !== "function") {
      throw new Error(`VIMPVehicle.${method}: this VIMP client cannot read or write vehicle handling.`);
    }
    return vehicle as VimpVehicleHandling;
  }
}
