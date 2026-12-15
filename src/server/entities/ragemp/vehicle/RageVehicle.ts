import { toEntityAlpha } from "../../../../shared/internal/entityPresentationMeta";
import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { rageTrailerHitches } from "./RageTrailerHitches";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";
import {
  isVehiclePartDamageEmpty,
  isVehicleTyreIndex,
  isVehicleWindowIndex,
  readVehiclePartDamage,
  withVehiclePartDamage,
} from "../../../../shared/internal/vehiclePartDamage";
import { RGBA } from "../../../../shared/common/utils";
import { type RagePlayer } from "../player/RagePlayer";
import { RockMod } from "../../../RockMod";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import {
  VEHICLE_INDICATOR_MODES,
  VEHICLE_STATE_META,
  isVehicleDoorIndex,
  readVehicleDoors,
  readVehicleExtras,
  withVehicleDoor,
  withVehicleExtra,
} from "../../../../shared/internal/vehicleStateMeta";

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

  private static readonly _minColorId = 0;

  private static readonly _maxColorId = 159;

  private static readonly _engineHealthPollMs = 500;

  private static readonly _engineHealthGraceMs = 2000;

  private _engineHealthWatch: ReturnType<typeof setInterval> | null = null;

  public get bodyHealth(): number {
    return this.mpEntity.bodyHealth;
  }

  // The RAGE:MP server has no petrol tank health; only clients read it.
  public get petrolTankHealth(): number | undefined {
    return undefined;
  }

  public get engineHealth(): number {
    const pending = this.mpEntity.getVariable<number>(VEHICLE_STATE_META.engineHealth);
    return typeof pending === "number" ? pending : this.mpEntity.engineHealth;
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

  public get hitch(): IVehicleHitch | null {
    return rageTrailerHitches.get(this);
  }

  // RAGE has no server hitch: clients hitch the pair from a vehicle variable.
  public setTrailer(cab: IVehicle | null, kind: VehicleHitchKind = "trailer", forced = false): boolean {
    return rageTrailerHitches.set(this, cab, kind, forced);
  }

  public override setDimension(value: number): void {
    super.setDimension(value);
    rageTrailerHitches.onDimensionChange(this);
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

  public setBodyHealth(value: number): boolean {
    this.mpEntity.bodyHealth = value;
    return true;
  }

  // RAGE keeps engine health read-only on the server: streamed clients apply it and the syncer reports it back.
  public setEngineHealth(value: number): boolean {
    const reported = this.mpEntity.engineHealth;
    this.mpEntity.setVariable(VEHICLE_STATE_META.engineHealth, value);
    this._awaitEngineHealthSync(reported, value);
    return true;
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

  // Per-side neon, tyre smoke and xenon have no synced RAGE property: clients apply them.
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

  // The primary finish goes with RAGE's paint; the secondary finish and both colours stay, and so do pearlescent and wheel colours.
  public setPaintType(paintType: number): void {
    const pearlescentColor = this.mpEntity.pearlescentColor;
    const wheelColor = this.mpEntity.wheelColor;
    this.mpEntity.setPaint(Math.trunc(paintType), this.primaryColor, this.mpEntity.getPaint(1), this.secondaryColor);
    this.mpEntity.pearlescentColor = pearlescentColor;
    this.mpEntity.wheelColor = wheelColor;
  }

  public setDashboardColor(colorIndex: number): void {
    this.mpEntity.dashboardColor = Math.trunc(colorIndex);
  }

  public setInteriorColor(colorIndex: number): void {
    this.mpEntity.trimColor = Math.trunc(colorIndex);
  }

  /** The RAGE:MP server has no vehicle dirt: the last set level, applied by streamed clients. */
  public get dirtLevel(): number {
    const level = this.mpEntity.getVariable<number>(VEHICLE_STATE_META.dirtLevel);
    return typeof level === "number" ? level : 0;
  }

  public setDirtLevel(value: number): void {
    this.mpEntity.setVariable(VEHICLE_STATE_META.dirtLevel, value);
  }

  public get livery(): number {
    return this.mpEntity.livery;
  }

  public setLivery(value: number): void {
    this.mpEntity.livery = value;
  }

  public isExtraEnabled(extraId: number): boolean {
    return readVehicleExtras(this.getNetData(VEHICLE_STATE_META.extras))[String(Math.trunc(extraId))] === true;
  }

  public setExtraEnabled(extraId: number, enabled: boolean): void {
    this.setNetData(
      VEHICLE_STATE_META.extras,
      withVehicleExtra(this.getNetData(VEHICLE_STATE_META.extras), extraId, enabled),
    );
  }

  // No server door control on RAGE:MP: streamed clients apply the target (stream-in instant, a change swings).
  public setDoorOpen(door: number, open: boolean | null, _instant?: boolean): boolean {
    if (!isVehicleDoorIndex(door)) {
      console.warn(`[rock-mod] RageVehicle.setDoorOpen: bad door index ${door} for vehicle ${this.id}`);
      return false;
    }
    this.setNetData(VEHICLE_STATE_META.doors, withVehicleDoor(this.getNetData(VEHICLE_STATE_META.doors), door, open));
    return true;
  }

  public getDoorState(door: number): boolean | null {
    const open = readVehicleDoors(this.getNetData(VEHICLE_STATE_META.doors))[String(door)];
    return typeof open === "boolean" ? open : null;
  }

  // No server part control on RAGE:MP: streamed clients apply and hold the damage in the entity variable.
  public breakDoor(door: number): boolean {
    if (!isVehicleDoorIndex(door)) return this._badPart("breakDoor", door);
    return this._setPartDamage(withVehiclePartDamage(this._partDamageVariable(), { kind: "door", index: door }));
  }

  public setTyreState(tyre: number, state: "flat" | "rim"): boolean {
    if (!isVehicleTyreIndex(tyre) || (state !== "flat" && state !== "rim")) return this._badPart("setTyreState", tyre);
    return this._setPartDamage(withVehiclePartDamage(this._partDamageVariable(), { kind: "tyre", index: tyre, state }));
  }

  public removeWheel(tyre: number): boolean {
    if (!isVehicleTyreIndex(tyre)) return this._badPart("removeWheel", tyre);
    return this._setPartDamage(withVehiclePartDamage(this._partDamageVariable(), { kind: "wheel", index: tyre }));
  }

  public removeWindow(window: number): boolean {
    if (!isVehicleWindowIndex(window)) return this._badPart("removeWindow", window);
    return this._setPartDamage(withVehiclePartDamage(this._partDamageVariable(), { kind: "window", index: window }));
  }

  public removeBumper(front: boolean): boolean {
    return this._setPartDamage(
      withVehiclePartDamage(this._partDamageVariable(), { kind: "bumper", front: front === true }),
    );
  }

  public setEnvEffScale(scale: number | null): boolean {
    if (scale !== null && !Number.isFinite(scale)) return this._badPart("setEnvEffScale", scale);
    return this._setPartDamage(withVehiclePartDamage(this._partDamageVariable(), { kind: "envEff", scale }));
  }

  public getPartDamage(): IVehiclePartDamage {
    return readVehiclePartDamage(this._partDamageVariable());
  }

  public get frozen(): boolean {
    return this.mpEntity.getVariable<boolean>(VEHICLE_STATE_META.frozen) === true;
  }

  public setFrozen(frozen: boolean): boolean {
    this.mpEntity.setVariable(VEHICLE_STATE_META.frozen, frozen === true ? true : null);
    return true;
  }

  private _partDamageVariable(): unknown {
    return this.mpEntity.getVariable<unknown>(VEHICLE_STATE_META.partDamage);
  }

  private _setPartDamage(damage: IVehiclePartDamage): boolean {
    this.mpEntity.setVariable(VEHICLE_STATE_META.partDamage, isVehiclePartDamageEmpty(damage) ? null : damage);
    return true;
  }

  private _badPart(method: string, index: number): boolean {
    console.warn(`[rock-mod] RageVehicle.${method}: bad index or value ${String(index)} for vehicle ${this.id}`);
    return false;
  }

  public explode(): void {
    return this.mpEntity.explode();
  }

  // The server copy of health follows the syncer later; set it now so the repair reads back at once.
  // Part damage goes first: clients drop it before the repair fixes their copy.
  public repair(): boolean {
    this.mpEntity.setVariable(VEHICLE_STATE_META.partDamage, null);
    this.mpEntity.repair();
    this.setBodyHealth(1000);
    this.setEngineHealth(1000);
    return true;
  }

  public override destroy(): void {
    this._stopEngineHealthWatch();
    rageTrailerHitches.forgetVehicle(this);
    super.destroy();
  }

  // A stale value would heal the engine on the next stream-in, so it is dropped once a syncer reported a new health.
  private _awaitEngineHealthSync(reported: number, value: number): void {
    this._stopEngineHealthWatch();
    const startedAt = Date.now();
    this._engineHealthWatch = setInterval(() => {
      if (!mp.vehicles.exists(this.mpEntity)) {
        this._stopEngineHealthWatch();
        return;
      }
      const synced = this.mpEntity.engineHealth !== reported;
      // Nothing changes when the value equals the reported one; clients got it after the grace period.
      const unchanged = value === reported && Date.now() - startedAt >= RageVehicle._engineHealthGraceMs;
      if (!synced && !unchanged) return;
      this._stopEngineHealthWatch();
      this.mpEntity.setVariable(VEHICLE_STATE_META.engineHealth, null);
    }, RageVehicle._engineHealthPollMs);
  }

  private _stopEngineHealthWatch(): void {
    if (!this._engineHealthWatch) return;
    clearInterval(this._engineHealthWatch);
    this._engineHealthWatch = null;
  }

  private static _clampColorId(value: number): number {
    return MathClamp(value, RageVehicle._minColorId, RageVehicle._maxColorId);
  }

  public get alpha(): number {
    return toEntityAlpha(this.mpEntity.alpha);
  }

  public setAlpha(alpha: number): void {
    this.mpEntity.alpha = toEntityAlpha(alpha);
  }
}
