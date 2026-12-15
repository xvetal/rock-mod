import { toEntityAlpha } from "../../../../shared/internal/entityPresentationMeta";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { vimpFeature } from "../vimpFeature";
import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { VIMPEntity } from "../entity/VIMPEntity";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import { type IRGBA, RGBA } from "../../../../shared/common/utils";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { BaseObjectType } from "../../../../shared";
import { RockMod } from "../../../RockMod";
import { type VIMPPlayer } from "../player/VIMPPlayer";
import type { Vehicle as VimpVehicle } from "@vimp-mp/types/server";
import {
  VEHICLE_INDICATOR_LIGHTS,
  VEHICLE_INDICATOR_MODES,
  VEHICLE_STATE_META,
  VIMP_LEGACY_TUNING_META,
  indicatorModeFromLights,
  isVehicleDoorIndex,
} from "../../../../shared/internal/vehicleStateMeta";
import { VIMPVehicleLegacyTuning } from "./VIMPVehicleLegacyTuning";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";
import {
  emptyVehiclePartDamage,
  isVehicleTyreIndex,
  isVehicleWindowIndex,
  readVehiclePartDamage,
} from "../../../../shared/internal/vehiclePartDamage";

export interface IVIMPVehicleOptions {
  vimpVehicle: VimpVehicle;
  onDestroy: (vehicle: VIMPVehicle) => void;
}

type VimpVehicleWithNumberPlate = VimpVehicle & {
  numberPlate: string;
};

const NEON_ALL_SIDES = 0x0f;

/** GTA `eExplosionTag` EXP_TAG_CAR. */
const EXPLOSION_CAR = 7;

let explosionWarned = false;

function warnNoExplosion(): void {
  if (explosionWarned) return;
  explosionWarned = true;
  console.warn(
    "[rock-mod] VIMP: no vimp.supportsWorldEffects on this server; vehicle.explode only wrecks the vehicle without a blast",
  );
}

let partsWarned = false;

/** Server door and extra control; without it doors and extras are refused. */
function vimpSupportsVehicleParts(): boolean {
  if (vimp.supportsVehicleParts === true) return true;
  if (!partsWarned) {
    partsWarned = true;
    console.warn("[rock-mod] VIMP: no vimp.supportsVehicleParts on this server; vehicle doors and extras are refused");
  }
  return false;
}

const partDamageWarned = new Set<string>();

/** Server part damage and freeze (protocol 60); without them the methods return false. */
function vimpSupportsPartFeature(flag: "supportsVehicleDamageParts" | "supportsVehicleFreeze"): boolean {
  if (vimp[flag] === true) return true;
  if (!partDamageWarned.has(flag)) {
    partDamageWarned.add(flag);
    console.warn(`[rock-mod] VIMP: no vimp.${flag} on this server; vehicle part damage and freeze are refused`);
  }
  return false;
}

const VIMP_BODY_HEALTH_MIN = 0;
const VIMP_ENGINE_HEALTH_MIN = -4000;
const VIMP_HEALTH_MAX = 1000;
/** The platform stores health as f32. */
const HEALTH_READBACK_TOLERANCE = 0.5;

function clampHealth(value: number, min: number): number {
  return Math.min(VIMP_HEALTH_MAX, Math.max(min, value));
}

function healthMatches(actual: number, expected: number): boolean {
  return Number.isFinite(actual) && Math.abs(actual - expected) <= HEALTH_READBACK_TOLERANCE;
}

/** A tuning index the platform keeps; negative means the model's own value. */
function tuningIndex(value: number): number {
  const index = Math.trunc(value);
  return Number.isFinite(index) && index >= 0 ? index : -1;
}

export class VIMPVehicle extends VIMPEntity implements IVehicle {
  public get indicatorMode(): VehicleIndicatorMode {
    if (this._legacy) return this._legacy.indicatorMode;
    return indicatorModeFromLights(this._vimpVehicle.indicatorLights);
  }

  public get indicatorPhaseOn(): boolean {
    throw new Error("Vehicle.indicatorPhaseOn is only available on RockSandbox");
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    if (!VEHICLE_INDICATOR_MODES.includes(mode)) throw new TypeError(`Unknown vehicle indicator mode: ${String(mode)}`);
    if (this._legacy) this._legacy.setIndicatorMode(mode);
    else this._vimpVehicle.indicatorLights = VEHICLE_INDICATOR_LIGHTS[mode];
  }

  private readonly _vimpVehicle: VimpVehicle;

  private readonly _onDestroy: (vehicle: VIMPVehicle) => void;

  // TODO(remove): meta path for servers without vehicle tuning (protocol below 50).
  private readonly _legacy: VIMPVehicleLegacyTuning | null;

  // The platform forgets a target once damage detaches the door; kept here and set again on repair.
  private readonly _doorTargets = new Map<number, boolean>();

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

  public get petrolTankHealth(): number | undefined {
    return this._vimpVehicle.petrolTankHealth;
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
    return this._vimpVehicle.isDead;
  }

  public get trailer(): VIMPVehicle | null {
    return VIMPVehicle._wrap(this._vimpVehicle.trailer);
  }

  public get traileredBy(): VIMPVehicle | null {
    return VIMPVehicle._wrap(this._vimpVehicle.traileredBy);
  }

  public get hitch(): IVehicleHitch | null {
    if (vimp.supportsVehicleTrailer !== true) return null;
    const hitch = this._vimpVehicle.hitch;
    if (!hitch) return null;
    return { tractor: VIMPVehicle._wrap(hitch.tractor), kind: hitch.kind, forced: hitch.locked };
  }

  public setTrailer(cab: IVehicle | null, kind: VehicleHitchKind = "trailer", forced = false): boolean {
    if (!vimpFeature("supportsVehicleTrailer", "VIMPVehicle.setTrailer")) return false;
    if (cab === null) return this._vimpVehicle.unhitch();
    const tractor = vimp.vehicles.getById(cab.id);
    if (!tractor) return false;
    return this._vimpVehicle.hitchTo(tractor, { kind, locked: forced });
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
    if (this._legacy) return this._legacy.customPrimaryColor;
    return VIMPVehicle._toRgba(this._vimpVehicle.customPrimaryColor);
  }

  public get customSecondaryColor(): IRGBA {
    if (this._legacy) return this._legacy.customSecondaryColor;
    return VIMPVehicle._toRgba(this._vimpVehicle.customSecondaryColor);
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
    this._legacy = vimp.supportsVehicleTuning === true ? null : new VIMPVehicleLegacyTuning(options.vimpVehicle);
  }

  public override destroy(): void {
    // Release the registry entry even when the platform already dropped the object.
    try {
      if (this._vimpVehicle.isExists) this._vimpVehicle.destroy();
    } finally {
      this._onDestroy(this);
    }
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

  // The setter drops a refused write silently, so the result is the value read back.
  public setBodyHealth(value: number): boolean {
    const expected = clampHealth(value, VIMP_BODY_HEALTH_MIN);
    this._vimpVehicle.bodyHealth = value;
    return healthMatches(this._vimpVehicle.bodyHealth, expected);
  }

  public setEngineHealth(value: number): boolean {
    const expected = clampHealth(value, VIMP_ENGINE_HEALTH_MIN);
    this._vimpVehicle.engineHealth = value;
    return healthMatches(this._vimpVehicle.engineHealth, expected);
  }

  public setEngineOn(value: boolean): void {
    this._vimpVehicle.engineOn = value;
    this._legacy?.setEngineOn(value);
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
    if (this._legacy) this._legacy.clearCustomPrimaryColor();
    else this._vimpVehicle.customPrimaryColor = null;
  }

  public setSecondaryColor(value: number): void {
    this._vimpVehicle.secondaryColor = value;
    if (this._legacy) this._legacy.clearCustomSecondaryColor();
    else this._vimpVehicle.customSecondaryColor = null;
  }

  public setCustomPrimaryColor(value: IRGBA): void {
    if (this._legacy) this._legacy.setCustomPrimaryColor(value);
    else this._vimpVehicle.customPrimaryColor = { r: value.r, g: value.g, b: value.b };
  }

  public setCustomSecondaryColor(value: IRGBA): void {
    if (this._legacy) this._legacy.setCustomSecondaryColor(value);
    else this._vimpVehicle.customSecondaryColor = { r: value.r, g: value.g, b: value.b };
  }

  public setMod(modType: number, modIndex: number): void {
    if (this._legacy) this._legacy.setMod(modType, modIndex);
    else this._vimpVehicle.setMod(modType, modIndex);
  }

  public getMod(modType: number): number {
    if (this._legacy) return this._legacy.getMod(modType);
    return this._vimpVehicle.getMod(modType);
  }

  public setNeonEnabled(enabled: boolean): void {
    if (this._legacy) this._legacy.setNeonEnabled(enabled);
    else this._vimpVehicle.neonEnabled = enabled;
  }

  public setNeonSides(sides: readonly number[]): void {
    if (this._legacy) {
      this._legacy.setNeonSides(sides);
      return;
    }
    let mask = 0;
    for (const side of sides) {
      const index = Math.trunc(side);
      if (index >= 0 && index < 4) mask |= 1 << index;
    }
    this._vimpVehicle.neonSides = mask & NEON_ALL_SIDES;
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    if (this._legacy) this._legacy.setTyreSmokeColor(r, g, b);
    else this._vimpVehicle.tyreSmokeColor = { r, g, b };
  }

  public setHeadlightColor(colorIndex: number): void {
    if (this._legacy) this._legacy.setIndex(VEHICLE_STATE_META.headlightColor, colorIndex);
    else this._vimpVehicle.headlightColor = tuningIndex(colorIndex);
  }

  public setPaintType(paintType: number): void {
    if (this._legacy) this._legacy.setIndex(VEHICLE_STATE_META.paintType, paintType);
    else this._vimpVehicle.paintType = tuningIndex(paintType);
  }

  public setDashboardColor(colorIndex: number): void {
    if (this._legacy) this._legacy.setIndex(VEHICLE_STATE_META.dashboardColor, colorIndex);
    else this._vimpVehicle.dashboardColor = tuningIndex(colorIndex);
  }

  public setInteriorColor(colorIndex: number): void {
    if (this._legacy) this._legacy.setIndex(VEHICLE_STATE_META.interiorColor, colorIndex);
    else this._vimpVehicle.trimColor = tuningIndex(colorIndex);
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

  public isExtraEnabled(extraId: number): boolean {
    return vimp.supportsVehicleParts === true && this._vimpVehicle.getExtra(Math.trunc(extraId)) === true;
  }

  // On a live vehicle the platform rebuilds it, repairing damage for everyone.
  public setExtraEnabled(extraId: number, enabled: boolean): void {
    if (!vimpSupportsVehicleParts()) return;
    // False comes with the reason in the VIMP server log.
    this._vimpVehicle.setExtra(Math.trunc(extraId), enabled);
  }

  public setDoorOpen(door: number, open: boolean | null, instant = false): boolean {
    if (!isVehicleDoorIndex(door)) {
      console.warn(`[rock-mod] VIMPVehicle.setDoorOpen: bad door index ${door} for vehicle ${this.id}`);
      return false;
    }
    if (!vimpSupportsVehicleParts()) return false;
    if (open === null) this._doorTargets.delete(door);
    else this._doorTargets.set(door, open);
    // A detached door has nothing to show; repair applies the kept target.
    if (this._vimpVehicle.getDoorState(door) === "broken") return true;
    // False comes with the reason in the VIMP server log.
    return this._vimpVehicle.setDoorOpen(door, open, instant) !== false;
  }

  public getDoorState(door: number): boolean | null {
    return this._doorTargets.get(door) ?? null;
  }

  public setNeonColor(r: number, g: number, b: number): void {
    if (this._legacy) this._legacy.setNeonColor(r, g, b);
    else this._vimpVehicle.neonColor = { r, g, b };
  }

  public setWindowTint(tintType: number): void {
    if (this._legacy) this._legacy.setIndex(VIMP_LEGACY_TUNING_META.windowTint, tintType);
    else this._vimpVehicle.windowTint = tuningIndex(tintType);
  }

  public setWheelType(wheelType: number): void {
    if (this._legacy) this._legacy.setIndex(VIMP_LEGACY_TUNING_META.wheelType, wheelType);
    else this._vimpVehicle.wheelType = tuningIndex(wheelType);
  }

  public setPearlescentColor(colorIndex: number): void {
    if (this._legacy) this._legacy.setIndex(VIMP_LEGACY_TUNING_META.pearlescentColor, colorIndex);
    else this._vimpVehicle.pearlescentColor = tuningIndex(colorIndex);
  }

  public setWheelColor(colorIndex: number): void {
    if (this._legacy) this._legacy.setIndex(VIMP_LEGACY_TUNING_META.wheelColor, colorIndex);
    else this._vimpVehicle.wheelColor = tuningIndex(colorIndex);
  }

  public setPlateType(plateType: number): void {
    this._vimpVehicle.numberPlateType = plateType;
  }

  public explode(): void {
    this._vimpVehicle.bodyHealth = 0;
    this._vimpVehicle.engineHealth = -4000;
    this.setEngineOn(false);
    if (vimp.supportsWorldEffects !== true) {
      warnNoExplosion();
      return;
    }
    const p = this._vimpVehicle.position;
    const shown = vimp.world.createExplosion({ x: p.x, y: p.y, z: p.z }, EXPLOSION_CAR, {
      dimension: this._vimpVehicle.dimension,
    });
    if (!shown)
      console.warn(
        `[rock-mod] VIMPVehicle.explode: explosion refused for vehicle ${this.id}; reason in the VIMP server log`,
      );
  }

  public breakDoor(door: number): boolean {
    if (!isVehicleDoorIndex(door)) return this._badPart("breakDoor", door);
    return vimpSupportsPartFeature("supportsVehicleDamageParts") && this._vimpVehicle.breakDoor(door) !== false;
  }

  public setTyreState(tyre: number, state: "flat" | "rim"): boolean {
    if (!isVehicleTyreIndex(tyre) || (state !== "flat" && state !== "rim")) return this._badPart("setTyreState", tyre);
    return (
      vimpSupportsPartFeature("supportsVehicleDamageParts") && this._vimpVehicle.setTyreState(tyre, state) !== false
    );
  }

  public removeWheel(tyre: number): boolean {
    if (!isVehicleTyreIndex(tyre)) return this._badPart("removeWheel", tyre);
    return vimpSupportsPartFeature("supportsVehicleDamageParts") && this._vimpVehicle.removeWheel(tyre) !== false;
  }

  public removeWindow(window: number): boolean {
    if (!isVehicleWindowIndex(window)) return this._badPart("removeWindow", window);
    return vimpSupportsPartFeature("supportsVehicleDamageParts") && this._vimpVehicle.removeWindow(window) !== false;
  }

  public removeBumper(front: boolean): boolean {
    return (
      vimpSupportsPartFeature("supportsVehicleDamageParts") && this._vimpVehicle.removeBumper(front === true) !== false
    );
  }

  public setEnvEffScale(scale: number | null): boolean {
    if (scale !== null && !Number.isFinite(scale)) return this._badPart("setEnvEffScale", scale);
    if (!vimpSupportsPartFeature("supportsVehicleDamageParts")) return false;
    const value = scale === null ? null : Math.min(1, Math.max(0, scale));
    this._vimpVehicle.envEffScale = value;
    const read = this._vimpVehicle.envEffScale;
    return value === null ? read === null : read !== null && Math.abs(read - value) <= 0.01;
  }

  public getPartDamage(): IVehiclePartDamage {
    if (vimp.supportsVehicleDamageParts !== true) return emptyVehiclePartDamage();
    return readVehiclePartDamage(this._vimpVehicle.partDamage);
  }

  public get frozen(): boolean {
    return vimp.supportsVehicleFreeze === true && this._vimpVehicle.frozen === true;
  }

  public setFrozen(frozen: boolean): boolean {
    if (!vimpSupportsPartFeature("supportsVehicleFreeze")) return false;
    this._vimpVehicle.frozen = frozen === true;
    return this._vimpVehicle.frozen === (frozen === true);
  }

  private _badPart(method: string, index: number): boolean {
    console.warn(`[rock-mod] VIMPVehicle.${method}: bad index or value ${String(index)} for vehicle ${this.id}`);
    return false;
  }

  public repair(): boolean {
    // Also fixes dents, glass and tyres on every client.
    if (this._vimpVehicle.repair() === false) return false;
    for (const [door, open] of this._doorTargets) this._vimpVehicle.setDoorOpen(door, open, true);
    return true;
  }

  // Without a custom colour the contract reports black, as before.
  private static _toRgba(value: { r: number; g: number; b: number } | null): RGBA {
    return value ? new RGBA(value.r, value.g, value.b) : new RGBA(0, 0, 0);
  }

  // Platform alpha; older VIMP servers without visibility report opaque.
  public get alpha(): number {
    return vimp.supportsEntityVisibility === true ? toEntityAlpha(this._vimpVehicle.alpha) : 255;
  }

  public setAlpha(alpha: number): void {
    if (vimpFeature("supportsEntityVisibility", "VIMPVehicle.setAlpha")) this._vimpVehicle.alpha = toEntityAlpha(alpha);
  }
}
