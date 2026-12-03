import { type VehicleIndicatorMode, type VehicleHeadlightMode } from "../../../../shared/common/vehicle-lights";
import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IVehicle } from "../../common/vehicle/IVehicle";
import { RGBA } from "../../../../shared/common/utils";
import { type RagePlayer } from "../player/RagePlayer";
import { RockMod } from "../../../RockMod";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { VEHICLE_INDICATOR_MODES, VEHICLE_STATE_META } from "../../../../shared/internal/vehicleStateMeta";

export interface IRageVehicleOptions extends IRageEntityOptions<VehicleMp> {}

export class RageVehicle extends RageEntity<VehicleMp> implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    const mode = this.mpEntity.getVariable<VehicleIndicatorMode>(VEHICLE_STATE_META.indicatorMode);
    return mode !== null && VEHICLE_INDICATOR_MODES.includes(mode) ? mode : "off";
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    if (!VEHICLE_INDICATOR_MODES.includes(mode)) throw new TypeError(`Unknown vehicle indicator mode: ${String(mode)}`);
    this.mpEntity.setVariable(VEHICLE_STATE_META.indicatorMode, mode === "off" ? null : mode);
  }

  public get headlightMode(): VehicleHeadlightMode {
    throw new Error("Vehicle.headlightMode is only available on RockSandbox");
  }

  public setHeadlightMode(mode: VehicleHeadlightMode): void {
    void mode;
    throw new Error("Vehicle.setHeadlightMode is only available on RockSandbox");
  }

  private static readonly _minColorId = 0;

  private static readonly _maxColorId = 159;

  public get bodyHealth(): number {
    return this.mpEntity.bodyHealth;
  }

  public get engineHealth(): number {
    return this.mpEntity.engineHealth;
  }

  public get numberPlate(): string {
    return this.mpEntity.numberPlate;
  }

  public get isLocked(): boolean {
    return this.mpEntity.locked;
  }

  public get isDead(): boolean {
    return this.mpEntity.dead;
  }

  public get trailer(): RageVehicle | null {
    const trailer = this.mpEntity.trailer;
    return trailer ? (RockMod.instance.vehicles.findByID(trailer.id) as RageVehicle | null) : null;
  }

  public get traileredBy(): RageVehicle | null {
    const tractor = this.mpEntity.traileredBy;
    return tractor ? (RockMod.instance.vehicles.findByID(tractor.id) as RageVehicle | null) : null;
  }

  public get isEngineOn(): boolean {
    return this.mpEntity.engine;
  }

  public get primaryColor(): number {
    return this.mpEntity.getColor(0);
  }

  public get secondaryColor(): number {
    return this.mpEntity.getColor(1);
  }

  public get customPrimaryColor(): RGBA {
    const [r, g, b] = this.mpEntity.getColorRGB(0) ?? [0, 0, 0];
    return new RGBA(r, g, b);
  }

  public get customSecondaryColor(): RGBA {
    const [r, g, b] = this.mpEntity.getColorRGB(1) ?? [0, 0, 0];
    return new RGBA(r, g, b);
  }

  public get driver(): RagePlayer | null {
    const mpPlayer = this.mpEntity.getOccupant(0);

    if (!mpPlayer) {
      return null;
    }

    return RockMod.instance.players.getByID(mpPlayer.id) as RagePlayer;
  }

  public get passengers(): Set<RagePlayer> {
    const players: Set<RagePlayer> = new Set();

    for (const mpPlayer of this.mpEntity.getOccupants()) {
      const player = RockMod.instance.players.getByID(mpPlayer.id) as RagePlayer;
      players.add(player);
    }

    return players;
  }

  public constructor(options: IRageVehicleOptions) {
    super(options);
    if (this.mpEntity.getVariable(VEHICLE_STATE_META.engineOn) !== this.mpEntity.engine) {
      this.mpEntity.setVariable(VEHICLE_STATE_META.engineOn, this.mpEntity.engine);
    }
  }

  public setBodyHealth(value: number): void {
    this.mpEntity.bodyHealth = value;
  }

  public setEngineHealth(value: number): void {
    throw new Error(`Not implemented (setEngineHealth: ${value})`);
  }

  public setNumberPlate(value: string): void {
    this.mpEntity.numberPlate = value;
  }

  public setLocked(value: boolean): void {
    this.mpEntity.locked = value;
  }

  public setEngineOn(value: boolean): void {
    this.mpEntity.engine = value;
    this.mpEntity.setVariable(VEHICLE_STATE_META.engineOn, value);
  }

  public setPrimaryColor(value: number): void {
    return this.mpEntity.setColor(RageVehicle._clampColorId(value), this.secondaryColor);
  }

  public setSecondaryColor(value: number): void {
    return this.mpEntity.setColor(this.primaryColor, RageVehicle._clampColorId(value));
  }

  public setCustomPrimaryColor(value: RGBA): void {
    this.mpEntity.setColorRGB(
      value.r,
      value.g,
      value.b,
      this.customSecondaryColor.r,
      this.customSecondaryColor.g,
      this.customSecondaryColor.b,
    );
  }

  public setCustomSecondaryColor(value: RGBA): void {
    this.mpEntity.setColorRGB(
      this.customPrimaryColor.r,
      this.customPrimaryColor.g,
      this.customPrimaryColor.b,
      value.r,
      value.g,
      value.b,
    );
  }

  public setMod(modType: number, modIndex: number): void {
    this.mpEntity.setMod(modType, modIndex);
  }

  public getMod(modType: number): number {
    return this.mpEntity.getMod(modType);
  }

  public setNeonEnabled(enabled: boolean): void {
    this.mpEntity.neonEnabled = enabled;
  }

  public setNeonColor(r: number, g: number, b: number): void {
    this.mpEntity.setNeonColor(r, g, b);
  }

  public setWindowTint(tintType: number): void {
    this.mpEntity.windowTint = tintType;
  }

  public setWheelType(wheelType: number): void {
    this.mpEntity.wheelType = wheelType;
  }

  public setPearlescentColor(colorIndex: number): void {
    this.mpEntity.pearlescentColor = colorIndex;
  }

  public setWheelColor(colorIndex: number): void {
    this.mpEntity.wheelColor = colorIndex;
  }

  public setPlateType(plateType: number): void {
    this.mpEntity.numberPlateType = plateType;
  }

  // Per-side neon, tyre smoke, xenon, paint finish and cabin colours have no synced RAGE property: clients apply them.
  public setNeonSides(sides: readonly number[]): void {
    this.mpEntity.setVariable(
      VEHICLE_STATE_META.neonSides,
      sides.map((side) => Math.trunc(side)),
    );
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.tyreSmokeColor, { r, g, b });
  }

  public setHeadlightColor(colorIndex: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.headlightColor, Math.trunc(colorIndex));
  }

  public setPaintType(paintType: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.paintType, Math.trunc(paintType));
  }

  public setDashboardColor(colorIndex: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.dashboardColor, Math.trunc(colorIndex));
  }

  public setInteriorColor(colorIndex: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.interiorColor, Math.trunc(colorIndex));
  }

  /** The RAGE:MP server has no vehicle dirt. */
  public get dirtLevel(): number {
    throw new Error("[RAGE:server] Vehicle.dirtLevel: unsupported operation");
  }

  public setDirtLevel(_value: number): void {
    throw new Error("[RAGE:server] Vehicle.setDirtLevel: unsupported operation");
  }

  public get livery(): number {
    return this.mpEntity.livery;
  }

  public setLivery(value: number): void {
    this.mpEntity.livery = value;
  }

  public explode(): void {
    return this.mpEntity.explode();
  }

  public repair(): void {
    return this.mpEntity.repair();
  }

  private static _clampColorId(value: number): number {
    return MathClamp(value, RageVehicle._minColorId, RageVehicle._maxColorId);
  }
}
