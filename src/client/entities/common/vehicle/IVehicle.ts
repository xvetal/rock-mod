import { type IEntity, type IEntityOptions } from "../entity/IEntity";
import { type IRGB, type IVector3D } from "@shared/common/utils";
import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";

export interface IVehicleExplodeOptions {
  /** Explosion sound plays; default `true`. */
  audible?: boolean;
  /** No visible explosion effect; default `true`. */
  invisible?: boolean;
}

export interface IVehicleOptions extends IEntityOptions {}

export interface ILightState {
  lightsOn: boolean;
  highbeamsOn: boolean;
}

export interface IVehicle extends IEntity {
  /** Indicator mode set by the server; applied to the game on stream-in. */
  get indicatorMode(): VehicleIndicatorMode;
  get indicatorPhaseOn(): boolean;
  get bodyHealth(): number;
  get engineHealth(): number;
  get numberPlate(): string;
  get isDead(): boolean;
  setBodyHealth(value: number): void;
  setEngineHealth(value: number): void;
  setNumberPlate(value: string): void;
  /** Defaults: audible and invisible (no fireball). */
  explode(options?: IVehicleExplodeOptions): void;

  getPedInSeat(seat: number): number;
  setUndriveable(toggle: boolean): void;
  get maxNumberOfPassengers(): number;

  get gear(): number;
  get speed(): number;
  get isEngineRunning(): boolean;
  /** Engine state decided by the server; `isEngineRunning` is what the game runs now. */
  get syncedEngineOn(): boolean;
  setEngineOn(toggle: boolean, instantly: boolean, otherwise: boolean): void;
  get lightsState(): ILightState;
  get isLocked(): boolean;
  setIsLocked(value: boolean): void;

  setCustomPrimaryColour(color: IRGB): void;
  setCustomSecondaryColour(color: IRGB): void;
  get customPrimaryColour(): IRGB;
  get customSecondaryColour(): IRGB;

  setMod(modType: number, modIndex: number): void;
  getMod(modType: number): number;
  getNumMods(modType: number): number;
  setNeonLightEnabled(index: number, toggle: boolean): void;
  setNeonLightsColour(color: IRGB): void;
  setWindowTint(tintType: number): void;
  get windowTint(): number;
  setWheelType(wheelType: number): void;
  get wheelType(): number;
  setNumberPlateType(index: number): void;
  get numberPlateType(): number;

  setDoorOpen(doorIndex: number, loose: boolean, openInstantly: boolean): void;
  setDoorShut(doorIndex: number, instantly: boolean): void;
  setDoorBroken(doorIndex: number, deleteDoor: boolean): void;

  /** 0 — game default, 1 — always off, 2 — always on. */
  setLightsMode(mode: number): void;
  setSiren(toggle: boolean): void;
  isExtraEnabled(extraId: number): boolean;
  setExtraEnabled(extraId: number, enabled: boolean): void;
  /** Local game dirt 0..15; 0 when the vehicle is not streamed in. */
  get dirtLevel(): number;
  setDirtLevel(level: number): void;
  setTyreBurst(tyreIndex: number, onRim: boolean, damage: number): void;
  /** Removes the window glass without shards; 0..7 as in the game's window bones. */
  removeWindow(windowIndex: number): void;
  /** Rust and fade of the paint, 0..1. */
  setEnvEffScale(scale: number): void;
  applyDamage(offset: IVector3D, damage: number, radius: number, focusOnModel: boolean): void;
  /**
   * False where the platform cannot break a wheel off, or cannot confirm it (RAGE builds without
   * `isWheelBrokenOff`): the caller then treats the wheel as still on.
   */
  breakOffWheel(wheelIndex: number, deleteWheel: boolean): boolean;
  /** Removes the front or rear bumper; false where the platform cannot or the bumper is already off. */
  breakOffBumper(front: boolean): boolean;
  /**
   * Whether the wheel of a game tyre index (0-5, 45, 47) is off this client's entity: on 4 wheels tyres 0, 1, 4, 5
   * are the wheels, on 2 wheels 0 and 4. False when not streamed in or where the platform cannot tell.
   */
  isWheelRemoved(tyre: number): boolean;
  placeOnGround(): boolean;
  setForwardSpeed(speed: number): void;
  get isAlarmActive(): boolean;
  setAlarm(armed: boolean): void;
  startAlarm(): void;

  /** Hitch a trailer lying within `snapRadius` metres to this cab. */
  attachTrailer(trailer: IVehicle, snapRadius: number): void;
  detachTrailer(): void;
  get hasTrailerAttached(): boolean;
  /** Hang a vehicle on this tow truck's hook. */
  attachToTowHook(vehicle: IVehicle, rear: boolean, hookOffset: IVector3D): void;
  detachFromTowHook(vehicle: IVehicle): void;
  /** Game handle of the vehicle on this tow truck's hook; 0 when the hook is empty. */
  get towHookedHandle(): number;

  setHandling(field: string, value: number): void;
  getHandling(field: string): number;
  setEnginePowerMultiplier(value: number): void;
  setEngineTorqueMultiplier(value: number): void;
  modifyTopSpeed(value: number): void;
  setCheatPowerIncrease(value: number): void;

  toggleMod(modType: number, toggle: boolean): void;
  setTyreSmokeColor(r: number, g: number, b: number): void;
  setModColor1(paintType: number, color: number, p3: number): void;
  getModColor1(): { paintType: number; color: number; pearlescentColor: number };
  setExtraColours(pearlescentColor: number, wheelColor: number): void;
  getExtraColours(): { pearlescentColor: number; wheelColor: number };
  setHeadlightColor(colorIndex: number): void;
  setDashboardColor(colorIndex: number): void;
  setInteriorColor(colorIndex: number): void;
  /** What the game shows now; zeros/false when the vehicle is not streamed in. Neon index: 0 left, 1 right, 2 front, 3 back. */
  isNeonLightEnabled(index: number): boolean;
  getNeonLightsColour(): IRGB;
  getTyreSmokeColor(): IRGB;
  isToggleModOn(modType: number): boolean;
  /** Xenon colour index, 255 — the stock white. */
  getHeadlightColor(): number;
  getDashboardColor(): number;
  getInteriorColor(): number;
  getMaxBraking(): number;
  getAcceleration(): number;
  getMaxTraction(): number;
  getModelMaxSpeed(): number;
}
