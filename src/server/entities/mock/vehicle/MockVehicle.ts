import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import { MockEntity, type IMockEntityOptions } from "../entity/MockEntity";
import { type IRGBA, RGBA } from "../../../../shared/common/utils";
import { type MockPlayer } from "../player/MockPlayer";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";
import {
  emptyVehiclePartDamage,
  isVehicleTyreIndex,
  isVehicleWindowIndex,
  withVehiclePartDamage,
} from "../../../../shared/internal/vehiclePartDamage";

export interface IMockVehicleOptions extends IMockEntityOptions {
  engine?: boolean;
  locked?: boolean;
}

export class MockVehicle extends MockEntity implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    return this._indicatorMode;
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    this._indicatorMode = mode;
  }

  private _bodyHealth: number;

  private _engineHealth: number;

  private _petrolTankHealth = 1000;

  private _engineOn: boolean;

  private _numberPlate: string;

  private _isLocked: boolean;

  private _isDead: boolean;

  private _primaryColor: number;

  private _secondaryColor: number;

  private _customPrimaryColor: IRGBA;

  private _customSecondaryColor: IRGBA;

  private _passengers: Set<MockPlayer>;

  private _mods: Map<number, number>;

  private _neonEnabled: boolean;

  private _neonColor: { r: number; g: number; b: number };

  private _windowTint: number;

  private _wheelType: number;

  private _pearlescentColor = 0;

  private _wheelColor = 0;

  private _plateType: number;

  private _indicatorMode: VehicleIndicatorMode = "off";

  private readonly _appearance = new Map<string, unknown>();

  private readonly _doorTargets = new Map<number, boolean>();

  private _partDamage: IVehiclePartDamage = emptyVehiclePartDamage();

  private _frozen = false;

  public get bodyHealth(): number {
    return this._bodyHealth;
  }

  public get engineHealth(): number {
    return this._engineHealth;
  }

  public get petrolTankHealth(): number | undefined {
    return this._petrolTankHealth;
  }

  public setPetrolTankHealth(value: number): void {
    this._petrolTankHealth = value;
  }

  public get engineOn(): boolean {
    return this._engineOn;
  }

  public get isEngineOn(): boolean {
    return this._engineOn;
  }

  public get numberPlate(): string {
    return this._numberPlate;
  }

  public get isLocked(): boolean {
    return this._isLocked;
  }

  public get isDead(): boolean {
    return this._isDead;
  }

  public get trailer(): MockVehicle | null {
    return null;
  }

  public get traileredBy(): MockVehicle | null {
    return null;
  }

  public get primaryColor(): number {
    return this._primaryColor;
  }

  public get secondaryColor(): number {
    return this._secondaryColor;
  }

  public get customPrimaryColor(): RGBA {
    const { r, g, b, a = 255 } = this._customPrimaryColor;

    return new RGBA(r, g, b, a);
  }

  public get customSecondaryColor(): RGBA {
    const { r, g, b, a } = this._customSecondaryColor;

    return new RGBA(r, g, b, a);
  }

  public get neonEnabled(): boolean {
    return this._neonEnabled;
  }

  public get neonColor(): { r: number; g: number; b: number } {
    return this._neonColor;
  }

  public get windowTint(): number {
    return this._windowTint;
  }

  public get wheelType(): number {
    return this._wheelType;
  }

  public get pearlescentColor(): number {
    return this._pearlescentColor;
  }

  public get wheelColor(): number {
    return this._wheelColor;
  }

  public get plateType(): number {
    return this._plateType;
  }

  public get driver(): MockPlayer | null {
    for (const passenger of this._passengers.values()) {
      if (passenger.seat === 0) {
        return passenger;
      }
    }

    return null;
  }

  public get passengers(): Set<MockPlayer> {
    return this._passengers;
  }

  public constructor(options: IMockVehicleOptions) {
    super(options);

    this._engineOn = options.engine ?? false;
    this._bodyHealth = 1000;
    this._engineHealth = 1000;
    this._numberPlate = "";
    this._isLocked = options.locked ?? false;
    this._isDead = false;
    this._primaryColor = 0;
    this._secondaryColor = 0;
    this._customPrimaryColor = new RGBA(0, 0, 0);
    this._customSecondaryColor = new RGBA(0, 0, 0);
    this._passengers = new Set();
    this._mods = new Map();
    this._neonEnabled = false;
    this._neonColor = { r: 0, g: 0, b: 0 };
    this._windowTint = 0;
    this._wheelType = 0;
    this._plateType = 0;
  }

  public setBodyHealth(value: number): boolean {
    this._bodyHealth = value;
    return true;
  }

  public setEngineHealth(value: number): boolean {
    this._engineHealth = MathClamp(value, 0, 1000);
    return true;
  }

  public setEngineOn(value: boolean): void {
    this._engineOn = value;
  }

  public setNumberPlate(value: string): void {
    this._numberPlate = value;
  }

  public setLocked(value: boolean): void {
    this._isLocked = value;
  }

  public setPrimaryColor(value: number): void {
    this._primaryColor = value;
  }

  public setSecondaryColor(value: number): void {
    this._secondaryColor = value;
  }

  public setCustomPrimaryColor(value: RGBA): void {
    this._customPrimaryColor = value;
  }

  public setCustomSecondaryColor(value: RGBA): void {
    this._customSecondaryColor = value;
  }

  public setMod(modType: number, modIndex: number): void {
    this._mods.set(modType, modIndex);
  }

  public getMod(modType: number): number {
    return this._mods.get(modType) ?? -1;
  }

  public setNeonEnabled(enabled: boolean): void {
    this._neonEnabled = enabled;
  }

  public setNeonColor(r: number, g: number, b: number): void {
    this._neonColor = { r, g, b };
  }

  public setWindowTint(tintType: number): void {
    this._windowTint = tintType;
  }

  public setWheelType(wheelType: number): void {
    this._wheelType = wheelType;
  }

  public setPearlescentColor(colorIndex: number): void {
    this._pearlescentColor = colorIndex;
  }

  public setWheelColor(colorIndex: number): void {
    this._wheelColor = colorIndex;
  }

  public setPlateType(plateType: number): void {
    this._plateType = plateType;
  }

  public setNeonSides(sides: readonly number[]): void {
    this._appearance.set("neonSides", [...sides]);
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this._appearance.set("tyreSmokeColor", { r, g, b });
  }

  public setHeadlightColor(colorIndex: number): void {
    this._appearance.set("headlightColor", colorIndex);
  }

  public setPaintType(paintType: number): void {
    this._appearance.set("paintType", paintType);
  }

  public setDashboardColor(colorIndex: number): void {
    this._appearance.set("dashboardColor", colorIndex);
  }

  public setInteriorColor(colorIndex: number): void {
    this._appearance.set("interiorColor", colorIndex);
  }

  public get dirtLevel(): number {
    return (this._appearance.get("dirtLevel") as number | undefined) ?? 0;
  }

  public setDirtLevel(value: number): void {
    this._appearance.set("dirtLevel", value);
  }

  public get livery(): number {
    return (this._appearance.get("livery") as number | undefined) ?? -1;
  }

  public setLivery(value: number): void {
    this._appearance.set("livery", value);
  }

  public isExtraEnabled(extraId: number): boolean {
    return this._appearance.get(`extra:${extraId}`) === 1;
  }

  public setExtraEnabled(extraId: number, enabled: boolean): void {
    this._appearance.set(`extra:${extraId}`, enabled ? 1 : 0);
  }

  public setDoorOpen(door: number, open: boolean | null, _instant?: boolean): boolean {
    if (!Number.isInteger(door) || door < 0 || door > 7) return false;
    if (open === null) this._doorTargets.delete(door);
    else this._doorTargets.set(door, open);
    return true;
  }

  public getDoorState(door: number): boolean | null {
    return this._doorTargets.get(door) ?? null;
  }

  public breakDoor(door: number): boolean {
    if (!Number.isInteger(door) || door < 0 || door > 7) return false;
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "door", index: door });
    return true;
  }

  public setTyreState(tyre: number, state: "flat" | "rim"): boolean {
    if (!isVehicleTyreIndex(tyre) || (state !== "flat" && state !== "rim")) return false;
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "tyre", index: tyre, state });
    return true;
  }

  public removeWheel(tyre: number): boolean {
    if (!isVehicleTyreIndex(tyre)) return false;
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "wheel", index: tyre });
    return true;
  }

  public removeWindow(window: number): boolean {
    if (!isVehicleWindowIndex(window)) return false;
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "window", index: window });
    return true;
  }

  public removeBumper(front: boolean): boolean {
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "bumper", front: front === true });
    return true;
  }

  public setEnvEffScale(scale: number | null): boolean {
    if (scale !== null && !Number.isFinite(scale)) return false;
    this._partDamage = withVehiclePartDamage(this._partDamage, { kind: "envEff", scale });
    return true;
  }

  public getPartDamage(): IVehiclePartDamage {
    return this._partDamage;
  }

  public get frozen(): boolean {
    return this._frozen;
  }

  public setFrozen(frozen: boolean): boolean {
    this._frozen = frozen === true;
    return true;
  }

  public explode(): void {
    this.setBodyHealth(0);
    this.setEngineHealth(0);
  }

  public repair(): boolean {
    this._partDamage = emptyVehiclePartDamage();
    this.setBodyHealth(1000);
    this.setEngineHealth(1000);
    this._petrolTankHealth = 1000;
    return true;
  }

  public get hitch(): IVehicleHitch | null {
    return null;
  }

  public setTrailer(_cab: IVehicle | null, _kind?: VehicleHitchKind, _forced?: boolean): boolean {
    return false;
  }

  public get alpha(): number {
    throw new Error("Not implemented: MockVehicle.alpha");
  }

  public setAlpha(_alpha: number): void {
    throw new Error("Not implemented: MockVehicle.setAlpha");
  }
}
