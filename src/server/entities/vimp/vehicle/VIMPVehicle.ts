import { type VehicleIndicatorMode, type VehicleHeadlightMode } from "../../../../shared/common/vehicle-lights";
import { VIMPEntity } from "../entity/VIMPEntity";
import { type IVehicle } from "../../common/vehicle/IVehicle";
import { type IRGBA, RGBA } from "../../../../shared/common/utils";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { BaseObjectType } from "../../../../shared";
import { RockMod } from "../../../RockMod";
import { type VIMPPlayer } from "../player/VIMPPlayer";
import type { Vehicle as VimpVehicle } from "@vimp-mp/types/server";
import { VEHICLE_INDICATOR_MODES, VEHICLE_STATE_META } from "../../../../shared/internal/vehicleStateMeta";

export interface IVIMPVehicleOptions {
  vimpVehicle: VimpVehicle;
  onDestroy: (vehicle: VIMPVehicle) => void;
}

type VimpVehicleWithNumberPlate = VimpVehicle & {
  numberPlate: string;
};

export class VIMPVehicle extends VIMPEntity implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    const mode = this._vimpVehicle.getStreamSyncedMeta<VehicleIndicatorMode>(VEHICLE_STATE_META.indicatorMode);
    return mode !== undefined && VEHICLE_INDICATOR_MODES.includes(mode) ? mode : "off";
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    if (!VEHICLE_INDICATOR_MODES.includes(mode)) throw new TypeError(`Unknown vehicle indicator mode: ${String(mode)}`);
    this._setCompatibilityMeta(VEHICLE_STATE_META.indicatorMode, mode === "off" ? null : mode);
  }

  public get headlightMode(): VehicleHeadlightMode {
    throw new Error("Vehicle.headlightMode is only available on RockSandbox");
  }

  public setHeadlightMode(mode: VehicleHeadlightMode): void {
    void mode;
    throw new Error("Vehicle.setHeadlightMode is only available on RockSandbox");
  }

  private static readonly _customPrimaryColorMeta = "rockMod:customPrimaryColor";

  private static readonly _customSecondaryColorMeta = "rockMod:customSecondaryColor";

  private static readonly _vehicleModsMeta = "rockMod:vehicleMods";

  private static readonly _neonEnabledMeta = "rockMod:neonEnabled";

  private static readonly _neonColorMeta = "rockMod:neonColor";

  private static readonly _windowTintMeta = "rockMod:windowTint";

  private static readonly _wheelTypeMeta = "rockMod:wheelType";

  private static readonly _pearlescentColorMeta = "rockMod:pearlescentColor";

  private static readonly _wheelColorMeta = "rockMod:wheelColor";

  private readonly _vimpVehicle: VimpVehicle;

  private readonly _onDestroy: (vehicle: VIMPVehicle) => void;

  private readonly _mods = new Map<number, number>();

  private _customPrimaryColor = new RGBA(0, 0, 0);

  private _customSecondaryColor = new RGBA(0, 0, 0);

  public override get id(): number {
    return this._vimpVehicle.id;
  }

  public override get type(): BaseObjectType {
    return BaseObjectType.Vehicle;
  }

  public override get isExists(): boolean {
    return this._vimpVehicle.isExists;
  }

  public override get position(): IVector3D {
    const p = this._vimpVehicle.position;
    return new Vector3D(p.x, p.y, p.z);
  }

  public override get dimension(): number {
    return this._vimpVehicle.dimension;
  }

  public override get model(): number {
    return this._vimpVehicle.model;
  }

  public override get rotation(): IVector3D {
    const r = this._vimpVehicle.rotation;
    return new Vector3D(r.x, r.y, r.z);
  }

  public get bodyHealth(): number {
    return this._vimpVehicle.bodyHealth;
  }

  public get engineHealth(): number {
    return this._vimpVehicle.engineHealth;
  }

  public get numberPlate(): string {
    return (this._vimpVehicle as VimpVehicleWithNumberPlate).numberPlate;
  }

  public get isLocked(): boolean {
    const lockState = this._vimpVehicle.lockState;
    return lockState !== 0 && lockState !== 1;
  }

  public get isDead(): boolean {
    if (!this.isExists) return true;
    // Platform builds with health sync report the wreck itself; older ones only know the body health.
    const dead = (this._vimpVehicle as { isDead?: unknown }).isDead;
    return typeof dead === "boolean" ? dead : this.bodyHealth <= 0;
  }

  // Platform builds without driverless vehicle sync have no such fields and report null.
  public get trailer(): VIMPVehicle | null {
    return VIMPVehicle._wrap((this._vimpVehicle as { trailer?: { id: number } | null }).trailer);
  }

  public get traileredBy(): VIMPVehicle | null {
    return VIMPVehicle._wrap((this._vimpVehicle as { traileredBy?: { id: number } | null }).traileredBy);
  }

  private static _wrap(vehicle: { id: number } | null | undefined): VIMPVehicle | null {
    if (!vehicle) return null;
    return RockMod.instance.vehicles.findByID(vehicle.id) as VIMPVehicle | null;
  }

  public get isEngineOn(): boolean {
    return this._vimpVehicle.engineOn;
  }

  public get primaryColor(): number {
    return this._vimpVehicle.primaryColor;
  }

  public get secondaryColor(): number {
    return this._vimpVehicle.secondaryColor;
  }

  public get customPrimaryColor(): IRGBA {
    return this._customPrimaryColor;
  }

  public get customSecondaryColor(): IRGBA {
    return this._customSecondaryColor;
  }

  public get driver(): VIMPPlayer | null {
    const vimpDriver = this._vimpVehicle.driver;
    if (!vimpDriver) return null;
    return RockMod.instance.players.findByID(vimpDriver.id) as VIMPPlayer | null;
  }

  public get passengers(): Set<VIMPPlayer> {
    const passengers = new Set<VIMPPlayer>();
    for (const vimpPassenger of this._vimpVehicle.passengers) {
      const player = RockMod.instance.players.findByID(vimpPassenger.id) as VIMPPlayer | null;
      if (player) {
        passengers.add(player);
      }
    }
    return passengers;
  }

  protected override get vimpMeta(): VimpVehicle {
    return this._vimpVehicle;
  }

  public constructor(options: IVIMPVehicleOptions) {
    super();
    this._vimpVehicle = options.vimpVehicle;
    this._onDestroy = options.onDestroy;
    this._restoreCompatibilityState();
  }

  public override destroy(): void {
    if (!this._vimpVehicle.isExists) return;
    this._vimpVehicle.destroy();
    this._onDestroy(this);
  }

  public override setPosition(value: IVector3D): void {
    this._vimpVehicle.position = { x: value.x, y: value.y, z: value.z };
  }

  public override setDimension(value: number): void {
    this._vimpVehicle.dimension = value;
  }

  public override setModel(value: string): void {
    this._vimpVehicle.model = RockMod.instance.utils.hash(value);
  }

  public override setRotation(value: IVector3D): void {
    this._vimpVehicle.rotation = { x: value.x, y: value.y, z: value.z };
  }

  public setBodyHealth(value: number): void {
    this._vimpVehicle.bodyHealth = value;
  }

  public setEngineHealth(value: number): void {
    this._vimpVehicle.engineHealth = value;
  }

  public setEngineOn(value: boolean): void {
    this._vimpVehicle.engineOn = value;
    this._setCompatibilityMeta(VEHICLE_STATE_META.engineOn, value);
  }

  public setNumberPlate(value: string): void {
    (this._vimpVehicle as VimpVehicleWithNumberPlate).numberPlate = value;
  }

  public setLocked(value: boolean): void {
    this._vimpVehicle.lockState = value ? 2 : 1;
  }

  // A palette colour replaces the custom one.
  public setPrimaryColor(value: number): void {
    this._vimpVehicle.primaryColor = value;
    this._customPrimaryColor = new RGBA(0, 0, 0);
    this._setCompatibilityMeta(VIMPVehicle._customPrimaryColorMeta, null);
  }

  public setSecondaryColor(value: number): void {
    this._vimpVehicle.secondaryColor = value;
    this._customSecondaryColor = new RGBA(0, 0, 0);
    this._setCompatibilityMeta(VIMPVehicle._customSecondaryColorMeta, null);
  }

  public setCustomPrimaryColor(value: IRGBA): void {
    this._customPrimaryColor = this._toRgba(value);
    this._setCompatibilityMeta(VIMPVehicle._customPrimaryColorMeta, this._customPrimaryColor);
  }

  public setCustomSecondaryColor(value: IRGBA): void {
    this._customSecondaryColor = this._toRgba(value);
    this._setCompatibilityMeta(VIMPVehicle._customSecondaryColorMeta, this._customSecondaryColor);
  }

  public setMod(modType: number, modIndex: number): void {
    this._mods.set(Math.trunc(modType), Math.trunc(modIndex));
    this._setCompatibilityMeta(VIMPVehicle._vehicleModsMeta, Object.fromEntries(this._mods));
  }

  public getMod(modType: number): number {
    return this._mods.get(Math.trunc(modType)) ?? -1;
  }

  public setNeonEnabled(enabled: boolean): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.neonSides, null);
    this._setCompatibilityMeta(VIMPVehicle._neonEnabledMeta, enabled);
  }

  public setNeonSides(sides: readonly number[]): void {
    this._setCompatibilityMeta(VIMPVehicle._neonEnabledMeta, null);
    this._setCompatibilityMeta(
      VEHICLE_STATE_META.neonSides,
      sides.map((side) => Math.trunc(side)),
    );
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.tyreSmokeColor, new RGBA(r, g, b));
  }

  public setHeadlightColor(colorIndex: number): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.headlightColor, Math.trunc(colorIndex));
  }

  public setPaintType(paintType: number): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.paintType, Math.trunc(paintType));
  }

  public setDashboardColor(colorIndex: number): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.dashboardColor, Math.trunc(colorIndex));
  }

  public setInteriorColor(colorIndex: number): void {
    this._setCompatibilityMeta(VEHICLE_STATE_META.interiorColor, Math.trunc(colorIndex));
  }

  public get dirtLevel(): number {
    return this._vimpVehicle.dirtLevel;
  }

  public setDirtLevel(value: number): void {
    this._vimpVehicle.dirtLevel = value;
  }

  public get livery(): number {
    return this._vimpVehicle.livery;
  }

  public setLivery(value: number): void {
    this._vimpVehicle.livery = value;
  }

  public setNeonColor(r: number, g: number, b: number): void {
    this._setCompatibilityMeta(VIMPVehicle._neonColorMeta, new RGBA(r, g, b));
  }

  public setWindowTint(tintType: number): void {
    this._setCompatibilityMeta(VIMPVehicle._windowTintMeta, Math.trunc(tintType));
  }

  public setWheelType(wheelType: number): void {
    this._setCompatibilityMeta(VIMPVehicle._wheelTypeMeta, Math.trunc(wheelType));
  }

  public setPearlescentColor(colorIndex: number): void {
    this._setCompatibilityMeta(VIMPVehicle._pearlescentColorMeta, Math.trunc(colorIndex));
  }

  public setWheelColor(colorIndex: number): void {
    this._setCompatibilityMeta(VIMPVehicle._wheelColorMeta, Math.trunc(colorIndex));
  }

  public setPlateType(plateType: number): void {
    this._vimpVehicle.numberPlateType = plateType;
  }

  public explode(): void {
    this._vimpVehicle.bodyHealth = 0;
    this._vimpVehicle.engineHealth = -4000;
    this.setEngineOn(false);
  }

  public repair(): void {
    // Platform builds with health sync also fix dents, glass and tyres on every client.
    const repair = (this._vimpVehicle as { repair?: () => boolean }).repair;
    if (typeof repair === "function") {
      repair.call(this._vimpVehicle);
      return;
    }
    this._vimpVehicle.bodyHealth = 1000;
    this._vimpVehicle.engineHealth = 1000;
  }

  private _restoreCompatibilityState(): void {
    if (this._vimpVehicle.getStreamSyncedMeta(VEHICLE_STATE_META.engineOn) !== this._vimpVehicle.engineOn) {
      this._setCompatibilityMeta(VEHICLE_STATE_META.engineOn, this._vimpVehicle.engineOn);
    }
    this._customPrimaryColor = this._readColorMeta(VIMPVehicle._customPrimaryColorMeta);
    this._customSecondaryColor = this._readColorMeta(VIMPVehicle._customSecondaryColorMeta);

    const mods = this._vimpVehicle.getStreamSyncedMeta<Record<string, unknown>>(VIMPVehicle._vehicleModsMeta);
    if (!mods || typeof mods !== "object") return;
    for (const [key, value] of Object.entries(mods)) {
      const modType = Number(key);
      const modIndex = Number(value);
      if (Number.isFinite(modType) && Number.isFinite(modIndex)) {
        this._mods.set(Math.trunc(modType), Math.trunc(modIndex));
      }
    }
  }

  private _readColorMeta(key: string): RGBA {
    const value = this._vimpVehicle.getStreamSyncedMeta<Partial<IRGBA>>(key);
    if (!value || typeof value !== "object") {
      return new RGBA(0, 0, 0);
    }

    return new RGBA(Number(value.r) || 0, Number(value.g) || 0, Number(value.b) || 0, value.a);
  }

  private _setCompatibilityMeta(key: string, value: unknown): void {
    // Meta is JSON-encoded, and RGBA keeps its channels in private fields behind getters.
    const serializable = value instanceof RGBA ? { r: value.r, g: value.g, b: value.b, a: value.a } : value;
    this._vimpVehicle.setStreamSyncedMeta(key, serializable);
  }

  private _toRgba(value: IRGBA): RGBA {
    return new RGBA(value.r, value.g, value.b, value.a);
  }
}
