import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { AltVEntity, type IAltVEntityOptions } from "../entity/AltVEntity";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import Vehicle = AltVServer.Vehicle;
import VehicleLockState = AltVShared.VehicleLockState;
import { RGBA } from "../../../../shared/common/utils";
import { type AltVPlayer } from "../player/AltVPlayer";
import { RockMod } from "../../../RockMod";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";

export interface IAltVVehicleOptions extends IAltVEntityOptions<Vehicle> {}

export class AltVVehicle extends AltVEntity<Vehicle> implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    throw new Error("Vehicle.indicatorMode is only available on RockSandbox");
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    void mode;
    throw new Error("Vehicle.setIndicatorMode is only available on RockSandbox");
  }

  private static readonly _minColorId = 0;

  private static readonly _maxColorId = 159;

  public get bodyHealth(): number {
    return this.mpEntity.bodyHealth;
  }

  public get engineHealth(): number {
    return this.mpEntity.engineHealth;
  }

  public get petrolTankHealth(): number | undefined {
    return this.mpEntity.petrolTankHealth;
  }

  public get numberPlate(): string {
    return this.mpEntity.numberPlateText;
  }

  public get isLocked(): boolean {
    return this.mpEntity.lockState > 1;
  }

  public get isDead(): boolean {
    return this.mpEntity.destroyed;
  }

  public get trailer(): AltVVehicle | null {
    const attached = this.mpEntity.attached;
    return attached ? (RockMod.instance.vehicles.findByID(attached.id) as AltVVehicle | null) : null;
  }

  public get traileredBy(): AltVVehicle | null {
    const tractor = this.mpEntity.attachedTo;
    return tractor ? (RockMod.instance.vehicles.findByID(tractor.id) as AltVVehicle | null) : null;
  }

  public get isEngineOn(): boolean {
    return this.mpEntity.engineOn;
  }

  public get primaryColor(): number {
    return this.mpEntity.primaryColor;
  }

  public get secondaryColor(): number {
    return this.mpEntity.secondaryColor;
  }

  public get customPrimaryColor(): RGBA {
    const { r, g, b, a } = this.mpEntity.customPrimaryColor;
    return new RGBA(r, g, b, a);
  }

  public get customSecondaryColor(): RGBA {
    const { r, g, b, a } = this.mpEntity.customSecondaryColor;
    return new RGBA(r, g, b, a);
  }

  public get driver(): AltVPlayer | null {
    const mpPlayer = this.mpEntity.driver;

    if (!mpPlayer) {
      return null;
    }

    return RockMod.instance.players.getByID(mpPlayer.id) as AltVPlayer;
  }

  public get passengers(): Set<AltVPlayer> {
    const players: Set<AltVPlayer> = new Set();

    for (const mpPlayer of Object.values(this.mpEntity.passengers)) {
      const player = RockMod.instance.players.getByID(mpPlayer.id) as AltVPlayer;
      players.add(player);
    }

    return players;
  }

  public constructor(options: IAltVVehicleOptions) {
    super(options);
  }

  public setBodyHealth(value: number): boolean {
    this.mpEntity.bodyHealth = value;
    return true;
  }

  public setEngineOn(value: boolean): void {
    this.mpEntity.engineOn = value;
  }

  public setEngineHealth(value: number): boolean {
    this.mpEntity.engineHealth = value;
    return true;
  }

  public setNumberPlate(value: string): void {
    this.mpEntity.numberPlateText = value;
  }

  public setLocked(value: boolean): void {
    this.mpEntity.lockState = value ? VehicleLockState.Locked : VehicleLockState.Unlocked;
  }

  public setPrimaryColor(value: number): void {
    this.mpEntity.primaryColor = AltVVehicle._clampColorId(value);
  }

  public setSecondaryColor(value: number): void {
    this.mpEntity.secondaryColor = AltVVehicle._clampColorId(value);
  }

  public setCustomPrimaryColor(value: RGBA): void {
    const { r, g, b, a } = value;
    this.mpEntity.customPrimaryColor = new AltVShared.RGBA(r, g, b, a);
  }

  public setCustomSecondaryColor(value: RGBA): void {
    const { r, g, b, a } = value;
    this.mpEntity.customSecondaryColor = new AltVShared.RGBA(r, g, b, a);
  }

  public setMod(modType: number, modIndex: number): void {
    this.mpEntity.setMod(modType, modIndex);
  }

  public getMod(modType: number): number {
    return this.mpEntity.getMod(modType);
  }

  public setNeonEnabled(enabled: boolean): void {
    this.mpEntity.neon = {
      ...this.mpEntity.neon,
      left: enabled,
      right: enabled,
      front: enabled,
      back: enabled,
    };
  }

  public setNeonColor(r: number, g: number, b: number): void {
    this.mpEntity.neonColor = new AltVShared.RGBA(r, g, b);
  }

  public setWindowTint(tintType: number): void {
    this.mpEntity.windowTint = tintType;
  }

  public setWheelType(wheelType: number): void {
    this.mpEntity.setWheels(wheelType, 0);
  }

  public setPearlescentColor(colorIndex: number): void {
    this.mpEntity.pearlColor = colorIndex;
  }

  public setWheelColor(colorIndex: number): void {
    this.mpEntity.wheelColor = colorIndex;
  }

  public setPlateType(plateType: number): void {
    this.mpEntity.numberPlateIndex = plateType;
  }

  public setNeonSides(sides: readonly number[]): void {
    throw new Error(`Not implemented (setNeonSides: ${sides.join(",")})`);
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    throw new Error(`Not implemented (setTyreSmokeColor: ${r},${g},${b})`);
  }

  public setHeadlightColor(colorIndex: number): void {
    throw new Error(`Not implemented (setHeadlightColor: ${colorIndex})`);
  }

  public setPaintType(paintType: number): void {
    throw new Error(`Not implemented (setPaintType: ${paintType})`);
  }

  public setDashboardColor(colorIndex: number): void {
    throw new Error(`Not implemented (setDashboardColor: ${colorIndex})`);
  }

  public setInteriorColor(colorIndex: number): void {
    throw new Error(`Not implemented (setInteriorColor: ${colorIndex})`);
  }

  public get dirtLevel(): number {
    return this.mpEntity.dirtLevel;
  }

  public setDirtLevel(value: number): void {
    this.mpEntity.dirtLevel = value;
  }

  public get livery(): number {
    return this.mpEntity.livery;
  }

  public setLivery(value: number): void {
    this.mpEntity.livery = value;
  }

  public isExtraEnabled(extraId: number): boolean {
    return this.mpEntity.getExtra(extraId);
  }

  public setExtraEnabled(extraId: number, enabled: boolean): void {
    this.mpEntity.setExtra(extraId, enabled);
  }

  public setDoorOpen(_door: number, _open: boolean | null, _instant?: boolean): boolean {
    throw new Error("Vehicle.setDoorOpen is not implemented on alt:V");
  }

  public getDoorState(_door: number): boolean | null {
    throw new Error("Vehicle.getDoorState is not implemented on alt:V");
  }

  public breakDoor(_door: number): boolean {
    throw new Error("Vehicle.breakDoor is not implemented on alt:V");
  }

  public setTyreState(_tyre: number, _state: "flat" | "rim"): boolean {
    throw new Error("Vehicle.setTyreState is not implemented on alt:V");
  }

  public removeWheel(_tyre: number): boolean {
    throw new Error("Vehicle.removeWheel is not implemented on alt:V");
  }

  public removeWindow(_window: number): boolean {
    throw new Error("Vehicle.removeWindow is not implemented on alt:V");
  }

  public removeBumper(_front: boolean): boolean {
    throw new Error("Vehicle.removeBumper is not implemented on alt:V");
  }

  public setEnvEffScale(_scale: number | null): boolean {
    throw new Error("Vehicle.setEnvEffScale is not implemented on alt:V");
  }

  public getPartDamage(): IVehiclePartDamage {
    throw new Error("Vehicle.getPartDamage is not implemented on alt:V");
  }

  public get frozen(): boolean {
    throw new Error("Vehicle.frozen is not implemented on alt:V");
  }

  public setFrozen(_frozen: boolean): boolean {
    throw new Error("Vehicle.setFrozen is not implemented on alt:V");
  }

  public explode(): void {
    this.mpEntity.engineHealth = 0;
    this.mpEntity.bodyHealth = 0;
  }

  public repair(): boolean {
    this.mpEntity.repair();
    return true;
  }

  private static _clampColorId(value: number): number {
    return MathClamp(value, AltVVehicle._minColorId, AltVVehicle._maxColorId);
  }

  public get hitch(): IVehicleHitch | null {
    return null;
  }

  public setTrailer(_cab: IVehicle | null, _kind?: VehicleHitchKind, _forced?: boolean): boolean {
    return false;
  }

  public get alpha(): number {
    throw new Error("Not implemented: AltVVehicle.alpha");
  }

  public setAlpha(_alpha: number): void {
    throw new Error("Not implemented: AltVVehicle.setAlpha");
  }
}
