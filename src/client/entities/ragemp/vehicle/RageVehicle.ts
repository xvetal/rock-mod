import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type ILightState, type IVehicle, type IVehicleExplodeOptions } from "../../common/vehicle/IVehicle";
import { type IRGB, RGBA } from "@shared/index";
import { type IVector3D } from "@shared/common/utils";
import { VEHICLE_INDICATOR_MODES, VEHICLE_STATE_META } from "@shared/internal/vehicleStateMeta";
import { type IVehiclePartDamage } from "@shared/common/vehicle-part-damage";
import { wheelOfTyre } from "@shared/internal/vehiclePartDamage";

export interface IRageVehicleOptions extends IRageEntityOptions<VehicleMp> {}

export class RageVehicle extends RageEntity<VehicleMp> implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    const mode = this.mpEntity.getVariable(VEHICLE_STATE_META.indicatorMode) as VehicleIndicatorMode | null | undefined;
    return mode !== null && mode !== undefined && VEHICLE_INDICATOR_MODES.includes(mode) ? mode : "off";
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public get bodyHealth(): number {
    return this.mpEntity.getBodyHealth();
  }

  public get engineHealth(): number {
    return this.mpEntity.getEngineHealth();
  }

  public get numberPlate(): string {
    return this.mpEntity.getNumberPlateText();
  }

  public get isDead(): boolean {
    return this.mpEntity.isDead();
  }

  public constructor(options: IRageVehicleOptions) {
    super(options);
  }

  public setBodyHealth(value: number): void {
    this.mpEntity.setBodyHealth(value);
  }

  public setEngineHealth(value: number): void {
    this.mpEntity.setEngineHealth(value);
  }

  public setNumberPlate(value: string): void {
    this.mpEntity.setNumberPlateText(value);
  }

  public explode(options?: IVehicleExplodeOptions): void {
    return this.mpEntity.explode(options?.audible ?? true, options?.invisible ?? true);
  }

  public getPedInSeat(seat: number): number {
    return this.mpEntity.getPedInSeat(seat);
  }

  public get gear(): number {
    return this.mpEntity.gear;
  }

  public get speed(): number {
    return this.mpEntity.getSpeed();
  }

  public get isEngineRunning(): boolean {
    return this.mpEntity.getIsEngineRunning();
  }

  public get lightsState(): ILightState {
    return this.mpEntity.getLightsState(1, 1);
  }

  public setUndriveable(toggle: boolean): void {
    this.mpEntity.setUndriveable(toggle);
  }

  public get maxNumberOfPassengers(): number {
    return this.mpEntity.getMaxNumberOfPassengers();
  }

  public get syncedEngineOn(): boolean {
    return this.mpEntity.getVariable(VEHICLE_STATE_META.engineOn) === true;
  }

  /** Game indicator lights; the server-side mode is applied by RageVehicleStateSync. */
  public applyIndicatorLights(left: boolean, right: boolean): void {
    this.mpEntity.setIndicatorLights(1, left);
    this.mpEntity.setIndicatorLights(0, right);
  }

  public setEngineOn(toggle: boolean, instantly: boolean, otherwise: boolean): void {
    this.mpEntity.setEngineOn(toggle, instantly, otherwise);
  }

  public get isLocked(): boolean {
    return this.mpEntity.locked;
  }

  public setIsLocked(value: boolean): void {
    this.mpEntity.locked = value;
  }

  public setCustomPrimaryColour(color: IRGB): void {
    this.mpEntity.setCustomPrimaryColour(color.r, color.g, color.b);
  }

  public setCustomSecondaryColour(color: IRGB): void {
    this.mpEntity.setCustomSecondaryColour(color.r, color.g, color.b);
  }

  public get customPrimaryColour(): IRGB {
    const color = this.mpEntity.getCustomPrimaryColour(0, 0, 0);
    return new RGBA(color.r, color.g, color.b);
  }

  public get customSecondaryColour(): IRGB {
    const color = this.mpEntity.getCustomSecondaryColour(0, 0, 0);
    return new RGBA(color.r, color.g, color.b);
  }

  public setMod(modType: number, modIndex: number): void {
    this.mpEntity.setMod(modType, modIndex);
  }

  public getMod(modType: number): number {
    return this.mpEntity.getMod(modType);
  }

  public getNumMods(modType: number): number {
    return this.mpEntity.getNumMods(modType);
  }

  public setNeonLightEnabled(index: number, toggle: boolean): void {
    this.mpEntity.setNeonLightEnabled(index, toggle);
  }

  public setNeonLightsColour(color: IRGB): void {
    this.mpEntity.setNeonLightsColour(color.r, color.g, color.b);
  }

  public setWindowTint(tintType: number): void {
    this.mpEntity.setWindowTint(tintType);
  }

  public get windowTint(): number {
    return this.mpEntity.getWindowTint();
  }

  public setWheelType(wheelType: number): void {
    this.mpEntity.setWheelType(wheelType);
  }

  public get wheelType(): number {
    return this.mpEntity.getWheelType();
  }

  public setNumberPlateType(index: number): void {
    this.mpEntity.setNumberPlateTextIndex(index);
  }

  public get numberPlateType(): number {
    return this.mpEntity.getNumberPlateTextIndex();
  }

  public setDoorOpen(doorIndex: number, loose: boolean, openInstantly: boolean): void {
    this.mpEntity.setDoorOpen(doorIndex, loose, openInstantly);
  }

  public setDoorShut(doorIndex: number, instantly: boolean): void {
    this.mpEntity.setDoorShut(doorIndex, instantly);
  }

  public setDoorBroken(doorIndex: number, deleteDoor: boolean): void {
    this.mpEntity.setDoorBroken(doorIndex, deleteDoor);
  }

  public setLightsMode(mode: number): void {
    this.mpEntity.setLights(mode);
  }

  public setSiren(toggle: boolean): void {
    this.mpEntity.setSiren(toggle);
  }

  public isExtraEnabled(extraId: number): boolean {
    return Boolean(this.mpEntity.isExtraTurnedOn(extraId));
  }

  public setExtraEnabled(extraId: number, enabled: boolean): void {
    // The native's flag disables the extra.
    this.mpEntity.setExtra(extraId, enabled ? 0 : 1);
  }

  public get dirtLevel(): number {
    return this.mpEntity.getDirtLevel();
  }

  public setDirtLevel(level: number): void {
    this.mpEntity.setDirtLevel(level);
  }

  public setTyreBurst(tyreIndex: number, onRim: boolean, damage: number): void {
    this.mpEntity.setTyreBurst(tyreIndex, onRim, damage);
  }

  public applyDamage(offset: IVector3D, damage: number, radius: number, focusOnModel: boolean): void {
    this.mpEntity.setDamage(offset.x, offset.y, offset.z, damage, radius, focusOnModel);
  }

  public removeWindow(windowIndex: number): void {
    this.mpEntity.removeWindow(windowIndex);
  }

  public setEnvEffScale(scale: number): void {
    if (this.handle) mp.game.vehicle.setEnveffScale(this.handle, scale);
  }

  public breakOffWheel(wheelIndex: number, deleteWheel: boolean): boolean {
    // Only test builds of the platform expose the wheel break-off; elsewhere nothing would happen.
    const entity = this.mpEntity as unknown as { breakOffWheel?: unknown; isWheelBrokenOff?: unknown };
    const breakOff = entity.breakOffWheel;
    if (typeof breakOff !== "function" || !this.handle) return false;
    try {
      breakOff.call(this.mpEntity, wheelIndex, false, deleteWheel, false, false);
      // The call itself reports nothing: the wheel state is the answer.
      return (
        typeof entity.isWheelBrokenOff === "function" &&
        entity.isWheelBrokenOff.call(this.mpEntity, wheelIndex) === true
      );
    } catch {
      return false;
    }
  }

  public isWheelRemoved(tyre: number): boolean {
    const wheel = this._wheelOfTyre(tyre);
    const isOff = (this.mpEntity as unknown as { isWheelBrokenOff?: unknown }).isWheelBrokenOff;
    if (wheel === null || typeof isOff !== "function" || !this.handle) return false;
    try {
      return isOff.call(this.mpEntity, wheel) === true;
    } catch {
      return false;
    }
  }

  /** Script part damage from the server; only parts that differ are written, so it can run again. */
  public applyPartDamage(damage: IVehiclePartDamage): void {
    const handle = this.handle;
    if (!handle) return;
    const vehicle = this.mpEntity;
    for (const door of damage.brokenDoors) {
      if (!vehicle.isDoorDamaged(door)) vehicle.setDoorBroken(door, true);
    }
    const removed: number[] = [];
    for (const tyre of damage.removedWheels) {
      if (this.isWheelRemoved(tyre)) {
        removed.push(tyre);
        continue;
      }
      const wheel = this._wheelOfTyre(tyre);
      if (wheel !== null && this.breakOffWheel(wheel, true)) removed.push(tyre);
      // The platform cannot take this wheel off: the tyre goes down to the rim.
      else this._burstTyre(handle, tyre, true);
    }
    for (const key of Object.keys(damage.tyres)) {
      const tyre = Number(key);
      if (!removed.includes(tyre)) this._burstTyre(handle, tyre, damage.tyres[tyre] === "rim");
    }
    for (const window of damage.removedWindows) {
      if (vehicle.isWindowIntact(window)) vehicle.removeWindow(window);
    }
    if (damage.removedBumpers.front && !vehicle.isBumperBrokenOff(true)) this.breakOffBumper(true);
    if (damage.removedBumpers.rear && !vehicle.isBumperBrokenOff(false)) this.breakOffBumper(false);
    if (damage.envEffScale !== null && Math.abs(mp.game.vehicle.getEnveffScale(handle) - damage.envEffScale) > 0.01) {
      mp.game.vehicle.setEnveffScale(handle, damage.envEffScale);
    }
  }

  private _burstTyre(handle: number, tyre: number, rim: boolean): void {
    if (mp.game.vehicle.isTyreBurst(handle, tyre, rim)) return;
    mp.game.vehicle.setTyresCanBurst(handle, true);
    mp.game.vehicle.setTyreBurst(handle, tyre, rim, 1000);
  }

  // RAGE:MP has no wheel count: bikes have 2 wheels, everything else is taken as 4.
  private _wheelOfTyre(tyre: number): number | null {
    const model = this.mpEntity.model;
    const twoWheels = mp.game.vehicle.isThisModelABike(model) || mp.game.vehicle.isThisModelABicycle(model);
    return wheelOfTyre(tyre, twoWheels ? 2 : 4);
  }

  public breakOffBumper(front: boolean): boolean {
    // Only test builds of the platform expose the bumper break-off; elsewhere nothing would happen.
    const breakOff = (this.mpEntity as unknown as { breakOffBumper?: unknown }).breakOffBumper;
    if (typeof breakOff !== "function" || !this.handle) return false;
    try {
      breakOff.call(this.mpEntity, front, true);
      return true;
    } catch {
      return false;
    }
  }

  public placeOnGround(): boolean {
    return Boolean(this.mpEntity.setOnGroundProperly());
  }

  public setForwardSpeed(speed: number): void {
    this.mpEntity.setForwardSpeed(speed);
  }

  public get isAlarmActive(): boolean {
    return Boolean(this.mpEntity.isAlarmActivated());
  }

  public setAlarm(armed: boolean): void {
    this.mpEntity.setAlarm(armed);
  }

  public startAlarm(): void {
    this.mpEntity.startAlarm();
  }

  // Hitch natives go by hash, as the RAGE wrappers name the tow truck calls inconsistently.
  public attachTrailer(trailer: IVehicle, snapRadius: number): void {
    if (this.handle && trailer.handle) mp.game.invoke("0x3C7D42D58F770B54", this.handle, trailer.handle, snapRadius);
  }

  public detachTrailer(): void {
    if (this.handle) mp.game.invoke("0x90532EDF0D2BDD86", this.handle);
  }

  public get hasTrailerAttached(): boolean {
    return this.handle ? Boolean(mp.game.invoke("0xE7CF3C4F9F489F0C", this.handle)) : false;
  }

  public attachToTowHook(vehicle: IVehicle, rear: boolean, hookOffset: IVector3D): void {
    if (!this.handle || !vehicle.handle) return;
    mp.game.invoke("0x29A16F8D621C4508", this.handle, vehicle.handle, rear, hookOffset.x, hookOffset.y, hookOffset.z);
  }

  public detachFromTowHook(vehicle: IVehicle): void {
    if (this.handle && vehicle.handle) mp.game.invoke("0xC2DB6B6708350ED8", this.handle, vehicle.handle);
  }

  public get towHookedHandle(): number {
    if (!this.handle) return 0;
    const hooked = Number(mp.game.invoke("0xEFEA18DCF10F8F75", this.handle));
    return Number.isFinite(hooked) && hooked > 0 ? hooked : 0;
  }

  public setHandling(field: string, value: number): void {
    this.mpEntity.setHandling(field, value);
  }

  public getHandling(field: string): number {
    return this.mpEntity.getHandling(field) as number;
  }

  public setEnginePowerMultiplier(value: number): void {
    this.mpEntity.setEnginePowerMultiplier(value);
  }

  public setEngineTorqueMultiplier(value: number): void {
    this.mpEntity.setEngineTorqueMultiplier(value);
  }

  public modifyTopSpeed(value: number): void {
    mp.game.vehicle.modifyTopSpeed(this.handle, value);
  }

  public setCheatPowerIncrease(value: number): void {
    mp.game.vehicle.setCheatPowerIncrease(this.handle, value);
  }

  public toggleMod(modType: number, toggle: boolean): void {
    this.mpEntity.toggleMod(modType, toggle);
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this.mpEntity.setTyreSmokeColor(r, g, b);
  }

  public setModColor1(paintType: number, color: number, p3: number): void {
    this.mpEntity.setModColor1(paintType, color, p3);
  }

  public getModColor1(): { paintType: number; color: number; pearlescentColor: number } {
    if (!this.handle) return { paintType: 0, color: 0, pearlescentColor: 0 };
    const result = mp.game.vehicle.getModColor1(this.handle);
    return { paintType: result.paintType, color: result.color, pearlescentColor: result.pearlescentColor };
  }

  public setExtraColours(pearlescentColor: number, wheelColor: number): void {
    this.mpEntity.setExtraColours(pearlescentColor, wheelColor);
  }

  public getExtraColours(): { pearlescentColor: number; wheelColor: number } {
    const colours = this.mpEntity.getExtraColours(0, 0);
    return { pearlescentColor: colours.pearlescentColor, wheelColor: colours.wheelColor };
  }

  public setHeadlightColor(colorIndex: number): void {
    // _SET_VEHICLE_HEADLIGHT_COLOUR — no RAGEMP wrapper, invoke native by hash
    mp.game.invoke("0xE41033B25D003A07", this.handle, colorIndex);
  }

  public setDashboardColor(colorIndex: number): void {
    // SET_VEHICLE_DASHBOARD_COLOUR — no RAGEMP wrapper, invoke native by hash
    mp.game.invoke("0x6089CDF6A57F326C", this.handle, colorIndex);
  }

  public setInteriorColor(colorIndex: number): void {
    // SET_VEHICLE_INTERIOR_COLOUR — no RAGEMP wrapper, invoke native by hash
    mp.game.invoke("0xF40DD601A65F7F19", this.handle, colorIndex);
  }

  public isNeonLightEnabled(index: number): boolean {
    return this.handle !== 0 && mp.game.vehicle.isNeonLightEnabled(this.handle, index);
  }

  public getNeonLightsColour(): IRGB {
    if (!this.handle) return { r: 0, g: 0, b: 0 };
    const { r, g, b } = mp.game.vehicle.getNeonLightsColour(this.handle);
    return { r, g, b };
  }

  public getTyreSmokeColor(): IRGB {
    if (!this.handle) return { r: 0, g: 0, b: 0 };
    const { r, g, b } = mp.game.vehicle.getTyreSmokeColor(this.handle);
    return { r, g, b };
  }

  public isToggleModOn(modType: number): boolean {
    return this.handle !== 0 && mp.game.vehicle.isToggleModOn(this.handle, modType);
  }

  public getHeadlightColor(): number {
    return this.handle ? mp.game.vehicle.getXenonLightsColor(this.handle) : 255;
  }

  public getDashboardColor(): number {
    return this.handle ? mp.game.vehicle.getDashboardColor(this.handle) : 0;
  }

  public getInteriorColor(): number {
    return this.handle ? mp.game.vehicle.getInteriorColor(this.handle) : 0;
  }

  public getMaxBraking(): number {
    return this.mpEntity.getMaxBraking();
  }

  public getAcceleration(): number {
    return this.mpEntity.getAcceleration();
  }

  public getMaxTraction(): number {
    return this.mpEntity.getMaxTraction();
  }

  public getModelMaxSpeed(): number {
    return mp.game.vehicle.getVehicleModelMaxSpeed(this.mpEntity.model);
  }
}
