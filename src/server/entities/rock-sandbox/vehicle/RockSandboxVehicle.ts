import { type VehicleIndicatorMode, type VehicleHeadlightMode } from "../../../../shared/common/vehicle-lights";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import { type IRGBA } from "../../../../shared/common/utils";
import { type IPlayer } from "../../common/player";
import { RockSandboxEntity } from "../entity/RockSandboxEntity";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";
import { gameVehicleRotation, nativeVehicleRotation } from "../../../../shared/internal/rockSandboxVehicleAxes";

import { type RockSandboxVehicle as NativeVehicle } from "@rock-sandbox/types/server";
import { BaseObjectType } from "../../../../shared";
import { Vector3D, type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { wrapPlayer } from "../player/RockSandboxPlayer";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";
export class RockSandboxVehicle extends RockSandboxEntity implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    return this._nativeVehicle.indicatorMode;
  }

  public get indicatorPhaseOn(): boolean {
    return this._nativeVehicle.indicatorPhaseOn;
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    this._nativeVehicle.setIndicatorMode(mode);
  }

  public get headlightMode(): VehicleHeadlightMode {
    return this._nativeVehicle.headlightMode;
  }

  public setHeadlightMode(mode: VehicleHeadlightMode): void {
    this._nativeVehicle.setHeadlightMode(mode);
  }

  public constructor(private readonly _nativeVehicle: NativeVehicle) {
    super();
  }

  public override getNetData(name: string): unknown {
    return this._nativeVehicle.getNetData(name);
  }

  public override setNetData(name: string, value: unknown): void {
    this._nativeVehicle.setNetData(name, value);
  }

  public override get id(): number {
    return this._nativeVehicle.id;
  }

  public override get type(): BaseObjectType {
    return BaseObjectType.Vehicle;
  }

  public override get isExists(): boolean {
    return this._nativeVehicle.isExists;
  }

  public override get model(): number {
    return this._nativeVehicle.modelHash;
  }

  public override get position(): IVector3D {
    const { x, y, z } = this._nativeVehicle.position;
    return new Vector3D(x, -z, y);
  }

  public override get rotation(): IVector3D {
    const { x, y, z } = gameVehicleRotation(this._nativeVehicle.rotation);
    return new Vector3D(x, y, z);
  }

  public override get dimension(): number {
    return this._nativeVehicle.dimension;
  }

  public override setPosition(value: IVector3D): void {
    this._nativeVehicle.setPosition({ x: value.x, y: value.z, z: -value.y });
  }

  public override setRotation(value: IVector3D): void {
    this._nativeVehicle.setRotation(nativeVehicleRotation(value));
  }

  public override setDimension(value: number): void {
    this._nativeVehicle.setDimension(value);
  }

  public override destroy(): void {
    this._nativeVehicle.destroy();
  }

  public get bodyHealth(): number {
    return this._nativeVehicle.bodyHealth;
  }

  public get engineHealth(): number {
    return this._nativeVehicle.engineHealth;
  }

  public get petrolTankHealth(): number | undefined {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.petrolTankHealth");
  }

  public get numberPlate(): string {
    return this._nativeVehicle.numberPlate;
  }

  public get isLocked(): boolean {
    return this._nativeVehicle.isLocked;
  }

  public get isDead(): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.isDead");
  }

  public get trailer(): RockSandboxVehicle | null {
    return null;
  }

  public get traileredBy(): RockSandboxVehicle | null {
    return null;
  }

  public get isEngineOn(): boolean {
    return this._nativeVehicle.engineOn;
  }

  public get primaryColor(): number {
    return this._nativeVehicle.primaryColor ?? -1;
  }

  public get secondaryColor(): number {
    return this._nativeVehicle.secondaryColor ?? -1;
  }

  public get customPrimaryColor(): IRGBA | null {
    return this._nativeVehicle.customPrimaryColor;
  }

  public get customSecondaryColor(): IRGBA | null {
    return this._nativeVehicle.customSecondaryColor;
  }

  public get driver(): IPlayer | null {
    const player = this._nativeVehicle.driver;
    return player === null ? null : wrapPlayer(player);
  }

  public get passengers(): Set<IPlayer> {
    return new Set(this._nativeVehicle.passengers.map(wrapPlayer));
  }

  public setBodyHealth(value: number): boolean {
    this._nativeVehicle.setBodyHealth(value);
    return true;
  }

  public setEngineHealth(value: number): boolean {
    this._nativeVehicle.setEngineHealth(value);
    return true;
  }

  public setEngineOn(value: boolean): void {
    this._nativeVehicle.setEngineOn(value);
  }

  public setNumberPlate(value: string): void {
    this._nativeVehicle.setNumberPlate(value);
  }

  public setLocked(value: boolean): void {
    this._nativeVehicle.setLocked(value);
  }

  public setPrimaryColor(value: number): void {
    this._nativeVehicle.setPrimaryColor(value);
  }

  public setSecondaryColor(value: number): void {
    this._nativeVehicle.setSecondaryColor(value);
  }

  public setCustomPrimaryColor(value: IRGBA): void {
    this._nativeVehicle.setCustomPrimaryColor({ r: value.r, g: value.g, b: value.b, a: value.a ?? 255 });
  }

  public setCustomSecondaryColor(value: IRGBA): void {
    this._nativeVehicle.setCustomSecondaryColor({ r: value.r, g: value.g, b: value.b, a: value.a ?? 255 });
  }

  public setMod(_modType: number, _modIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setMod");
  }

  public getMod(_modType: number): number {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.getMod");
  }

  public setNeonEnabled(_enabled: boolean): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setNeonEnabled");
  }

  public setNeonColor(_r: number, _g: number, _b: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setNeonColor");
  }

  public setWindowTint(_tintType: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setWindowTint");
  }

  public setWheelType(_wheelType: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setWheelType");
  }

  public setPearlescentColor(_colorIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setPearlescentColor");
  }

  public setWheelColor(_colorIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setWheelColor");
  }

  public setPlateType(_plateType: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setPlateType");
  }

  public setNeonSides(_sides: readonly number[]): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setNeonSides");
  }

  public setTyreSmokeColor(_r: number, _g: number, _b: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setTyreSmokeColor");
  }

  public setHeadlightColor(_colorIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setHeadlightColor");
  }

  public setPaintType(_paintType: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setPaintType");
  }

  public setDashboardColor(_colorIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setDashboardColor");
  }

  public setInteriorColor(_colorIndex: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setInteriorColor");
  }

  public get dirtLevel(): number {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.dirtLevel");
  }

  public setDirtLevel(_value: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setDirtLevel");
  }

  public get livery(): number {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.livery");
  }

  public setLivery(_value: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setLivery");
  }

  public isExtraEnabled(_extraId: number): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.isExtraEnabled");
  }

  public setExtraEnabled(_extraId: number, _enabled: boolean): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setExtraEnabled");
  }

  public setDoorOpen(_door: number, _open: boolean | null, _instant?: boolean): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setDoorOpen");
  }

  public getDoorState(_door: number): boolean | null {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.getDoorState");
  }

  public explode(): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.explode");
  }

  public breakDoor(_door: number): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.breakDoor");
  }

  public setTyreState(_tyre: number, _state: "flat" | "rim"): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setTyreState");
  }

  public removeWheel(_tyre: number): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.removeWheel");
  }

  public removeWindow(_window: number): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.removeWindow");
  }

  public removeBumper(_front: boolean): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.removeBumper");
  }

  public setEnvEffScale(_scale: number | null): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setEnvEffScale");
  }

  public getPartDamage(): IVehiclePartDamage {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.getPartDamage");
  }

  public get frozen(): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.frozen");
  }

  public setFrozen(_frozen: boolean): boolean {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setFrozen");
  }

  public repair(): boolean {
    this._nativeVehicle.repair();
    return true;
  }

  public get hitch(): IVehicleHitch | null {
    return null;
  }

  public setTrailer(_cab: IVehicle | null, _kind?: VehicleHitchKind, _forced?: boolean): boolean {
    return false;
  }

  public get alpha(): number {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.alpha");
  }

  public setAlpha(_alpha: number): void {
    return rockSandboxNotImplemented("server", "RockSandboxVehicle.setAlpha");
  }
}

const wrappers = new WeakMap<NativeVehicle, RockSandboxVehicle>();
export function wrapVehicle(vehicle: NativeVehicle): RockSandboxVehicle {
  const old = wrappers.get(vehicle);
  if (old) return old;
  const wrapper = new RockSandboxVehicle(vehicle);
  wrappers.set(vehicle, wrapper);
  return wrapper;
}
