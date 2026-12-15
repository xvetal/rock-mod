import { type IEntity, type IEntityOptions } from "../entity/IEntity";
import { type IRGBA } from "../../../../shared/common/utils";
import { type IPlayer } from "../player";
import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { type VehicleHitchKind } from "../../../../shared/internal/vehicleTrailerMeta";
import { type IVehiclePartDamage } from "../../../../shared/common/vehicle-part-damage";

export enum VehicleSeat {
  NONE = 255,
  DRIVER = 0,
  PASSENGER_1,
  PASSENGER_2,
  PASSENGER_3,
  PASSENGER_4,
  PASSENGER_5,
  PASSENGER_6,
  PASSENGER_7,
  PASSENGER_8,
  PASSENGER_9,
  PASSENGER_10,
  PASSENGER_11,
  PASSENGER_12,
  PASSENGER_13,
  PASSENGER_14,
  PASSENGER_15,
  PASSENGER_16,
}

export interface IVehicleOptions extends IEntityOptions {}

/** Server hitch of a towed vehicle. */
export interface IVehicleHitch {
  readonly tractor: IVehicle | null;
  readonly kind: VehicleHitchKind;
  /** The pair is hitched again when the game separates it; it never ends with `physics`. */
  readonly forced: boolean;
}

export interface IVehicle extends IEntity {
  /** Synced to every client and applied on stream-in. */
  get indicatorMode(): VehicleIndicatorMode;
  get indicatorPhaseOn(): boolean;
  setIndicatorMode(mode: VehicleIndicatorMode): void;
  get bodyHealth(): number;
  get engineHealth(): number;
  /** Petrol tank health, below zero it burns; undefined when the platform does not report it. */
  get petrolTankHealth(): number | undefined;
  get numberPlate(): string;
  get isLocked(): boolean;
  get isDead(): boolean;
  /** Vehicle hanging on this one's hitch or tow hook; null when none or the platform does not report it. */
  get trailer(): IVehicle | null;
  /** Vehicle towing this one; null when none or the platform does not report it. */
  get traileredBy(): IVehicle | null;
  /** Hitch of this vehicle as the towed one, set by `setTrailer` or by the driver's game; null when none. */
  get hitch(): IVehicleHitch | null;
  /**
   * Hitches this vehicle to `cab` (trailer hitch or tow hook); `null` ends the hitch with reason `script`.
   * Every client shows the pair, also after stream-in. `false` for the same vehicle, another dimension,
   * or a cab that already tows another vehicle or is towed itself. A physical break fires `rm::vehicleTrailerDetached`.
   */
  setTrailer(cab: IVehicle | null, kind?: VehicleHitchKind, forced?: boolean): boolean;
  /** Engine state decided by the server; clients read it as `syncedEngineOn`. */
  get isEngineOn(): boolean;
  /** RockSandbox uses -1 when the model retains its authored base paint. */
  get primaryColor(): number;
  get secondaryColor(): number;
  get customPrimaryColor(): IRGBA | null;
  get customSecondaryColor(): IRGBA | null;
  get driver(): IPlayer | null;
  get passengers(): Set<IPlayer>;
  /** False when the platform refused the write; the health then stays as it was. */
  setBodyHealth(value: number): boolean;
  /** False when the platform refused the write; the health then stays as it was. */
  setEngineHealth(value: number): boolean;
  setEngineOn(value: boolean): void;
  setNumberPlate(value: string): void;
  setLocked(value: boolean): void;
  setPrimaryColor(value: number): void;
  setSecondaryColor(value: number): void;
  setCustomPrimaryColor(value: IRGBA): void;
  setCustomSecondaryColor(value: IRGBA): void;
  setMod(modType: number, modIndex: number): void;
  getMod(modType: number): number;
  setNeonEnabled(enabled: boolean): void;
  setNeonColor(r: number, g: number, b: number): void;
  setWindowTint(tintType: number): void;
  setWheelType(wheelType: number): void;
  setPearlescentColor(colorIndex: number): void;
  setWheelColor(colorIndex: number): void;
  setPlateType(plateType: number): void;
  /** Neon only on the listed sides: 0 left, 1 right, 2 front, 3 back. */
  setNeonSides(sides: readonly number[]): void;
  setTyreSmokeColor(r: number, g: number, b: number): void;
  /** Xenon colour index; shown while the xenon mod (22) is on. */
  setHeadlightColor(colorIndex: number): void;
  /** Paint finish of the primary colour; pearlescent and wheel colours are kept. */
  setPaintType(paintType: number): void;
  setDashboardColor(colorIndex: number): void;
  setInteriorColor(colorIndex: number): void;
  /** Dirt on the body, 0 (clean) to 15; on the RAGE:MP server the last set level, applied by clients. */
  get dirtLevel(): number;
  setDirtLevel(value: number): void;
  /** Livery index of the model, -1 for none. */
  get livery(): number;
  setLivery(value: number): void;
  /** Model extra as last set on the server (false if never set); every client that streams the vehicle shows it. */
  isExtraEnabled(extraId: number): boolean;
  /** Set extras before the vehicle is in use: on VIMP a change rebuilds a live vehicle and repairs its damage. */
  setExtraEnabled(extraId: number, enabled: boolean): void;
  /**
   * Door target (0-3 seats, 4 hood, 5 trunk, 6-7 rear) every streaming client shows, also after stream-in; `null` gives
   * the door back to the game. False when the platform refused it or the index is bad; a valid target is kept.
   * A door detached by damage is not a refusal: the target waits and shows after repair.
   * @param instant Skip the swing; on the fallback path stream-in is instant and a change swings.
   */
  setDoorOpen(door: number, open: boolean | null, instant?: boolean): boolean;
  /** Target last set by `setDoorOpen` (true open, false closed), null when the game decides the door. */
  getDoorState(door: number): boolean | null;
  /*
   * Part damage every streaming client shows, also after stream-in; it only grows and `repair()` clears it.
   * Tyres and wheels use the game's tyre index (0-5, 45, 47). False for a bad index or where the platform
   * refused it (`capabilities.vehicles.partDamage`). On VIMP a vehicle with part damage leaves the
   * collision damage sync: dents from impacts are no longer sent to other players.
   */
  /** Detaches and deletes a door (0-7). */
  breakDoor(door: number): boolean;
  /** Deflates a tyre or bursts it down to the rim; a rim stays a rim. */
  setTyreState(tyre: number, state: "flat" | "rim"): boolean;
  /** Removes the wheel of a tyre index; a wheel the game cannot take off shows a tyre on the rim. */
  removeWheel(tyre: number): boolean;
  /** Removes a window (0-7) without shards. */
  removeWindow(window: number): boolean;
  removeBumper(front: boolean): boolean;
  /** Paint wear 0-1; `null` keeps the model's own. */
  setEnvEffScale(scale: number | null): boolean;
  getPartDamage(): IVehiclePartDamage;
  /** Every client holds the vehicle in place (`capabilities.vehicles.freeze`); kept by `repair()`. */
  get frozen(): boolean;
  setFrozen(frozen: boolean): boolean;
  explode(): void;
  /** False when the platform refused the repair. Clears part damage, keeps door targets and freeze. */
  repair(): boolean;
  /** Alpha every client sees, 0-255 (255 = opaque). */
  get alpha(): number;
  setAlpha(alpha: number): void;
}
