import { type IBaseObject, type IColshape, type IPed, type IPlayer, type IVehicle } from "../../../entities";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { type VehicleHitchKind, type VehicleTrailerDetachReason } from "../../../../shared/internal/vehicleTrailerMeta";

/** Frozen final values in SDK coordinates, supplied by platforms with historical exit state. */
export interface IPlayerQuitSnapshot {
  readonly id: number;
  readonly health: number;
  readonly weaponAmmo: number;
  readonly position: Readonly<Pick<IVector3D, "x" | "y" | "z">>;
  readonly heading: number;
  readonly dimension: number;
  /** The last command applied before the removal, as numbered by `RockMod.commands`. */
  readonly appliedCommands: bigint;
}

export interface IPlayerDamageContext {
  readonly weapon: number;
  readonly revision: bigint;
  readonly request: bigint;
  readonly life: bigint;
  readonly attackerLife: bigint;
  readonly tick: bigint;
  readonly previousHealth: number;
  readonly health: number;
  readonly healthLoss: number;
  readonly previousArmour: number;
  readonly armour: number;
  readonly armourLoss: number;
  readonly totalDamage: number;
  readonly baseDamage: number;
  readonly multiplier: number;
  readonly hits: Readonly<{ torso: number; head: number; arms: number; legs: number }>;
}

export interface IPlayerWeaponShot {
  readonly weapon: number;
  readonly ammoInClip: number;
  readonly ammo: number;
  readonly revision: bigint;
  readonly request: bigint;
  readonly life: bigint;
  readonly tick: bigint;
}

/** Rounds left in the clip after a shot, as the shooter's game measured them; not a checked shot. */
export interface IPlayerWeaponClip {
  readonly weapon: number;
  readonly ammoInClip: number;
}

/** A shot the server has checked, whether or not it calculated the shot's damage. */
export interface IPlayerWeaponShotCheck {
  readonly weapon: number;
  /** Rounds left in the clip right after the shot, as the shooter's game measured it, or `null` when unknown. */
  readonly ammoInClip: number | null;
  /** The platform accepted the shot and calculated its damage. */
  readonly accepted: boolean;
  /** Why no damage was calculated, lower case (`cadence`, `geometry`, ...), or `null` when accepted. */
  readonly rejection: string | null;
}

export type PlayerDamageCause =
  | "weapon"
  | "melee"
  | "explosion"
  | "fall"
  | "fire"
  | "drown"
  | "vehicle"
  | "npc"
  | "other";

/**
 * Damage about to be applied to a player. Answer synchronously: `cancel()` or `setDamage()`
 * called after the handler returned (for example after an `await`) is ignored.
 */
export interface IPlayerDamageRequest {
  /** Player who caused the damage, or `null` for the environment, NPCs or self-inflicted damage. */
  readonly attacker: IPlayer | null;
  /** Weapon hash the damage is attributed to, or `null` when unknown. */
  readonly weapon: number | null;
  readonly cause: PlayerDamageCause;
  /**
   * Bone of the first hit, or `null` when unknown (most causes other than shots). On VIMP this is
   * the GTA bone tag (`SKEL_*`), e.g. 31086 for the head or 24816 for the spine, not a body part.
   */
  readonly bone: number | null;
  /** Metres between attacker and victim, or `null` without an attacker. */
  readonly distance: number | null;
  /** Pellets of one shot that hit the victim; 1 otherwise. */
  readonly hits: number;
  /** Health the victim will lose (0-100), including the answer of earlier handlers. */
  readonly health: number;
  /** Armour the victim will lose (0-100). */
  readonly armour: number;
  /**
   * The platform's prediction for the current damage amounts, or `false` after cancellation.
   * After `setDamage()`, `null` means the platform could not recalculate the prediction.
   */
  readonly lethal: boolean | null;
  /** `health` and `armour` are the platform's best estimate. */
  readonly estimated: boolean;
  readonly cancelled: boolean;
  /** Applies no damage at all. Final: any later `setDamage()` is ignored and logged once. */
  cancel(): void;
  /** Replaces the amounts to apply, clamped to 0-100; `armour` defaults to 0. Ignored after `cancel()`. */
  setDamage(health: number, armour?: number): void;
}

export enum ServerInternalEventName {
  PlayerWeaponShot = "rm::playerWeaponShot",
  PlayerWeaponShotCheck = "rm::playerWeaponShotCheck",
  PlayerWeaponClip = "rm::playerWeaponClip",
  PlayerConnected = "rm::playerConnected",
  PlayerDisconnected = "rm::playerDisconnected",
  PlayerQuit = "rm::playerQuit",
  PlayerDeath = "rm::playerDeath",
  PlayerDamage = "rm::playerDamage",
  PlayerDamageRequest = "rm::playerDamageRequest",
  PlayerEnterVehicle = "rm::playerEnterVehicle",
  PlayerExitVehicle = "rm::playerExitVehicle",
  VehicleDeath = "rm::vehicleDeath",
  PlayerEnteredColshape = "rm::playerEnteredColshape",
  PlayerLeftColshape = "rm::playerLeftColshape",
  PlayerDimensionChange = "rm::playerDimensionChange",
  EntityCreated = "rm::entityCreated",
  EntityDestroyed = "rm::entityDestroyed",
  PedControllerChange = "rm::pedControllerChange",
  PlayerAnimationEnd = "rm::playerAnimationEnd",
  PlayerDetached = "rm::playerDetached",
  VehicleTrailerAttached = "rm::vehicleTrailerAttached",
  VehicleTrailerDetached = "rm::vehicleTrailerDetached",
}

export interface IServerInternalEvents {
  /** Fires only on platforms with `capabilities.combat.weaponShot`. */
  [ServerInternalEventName.PlayerWeaponShot]: (player: IPlayer, context: IPlayerWeaponShot) => void;
  /**
   * Fires for every shot the server checked, on platforms with `capabilities.combat.weaponShotCheck`.
   * On VIMP only for weapons the server gave, and only for shots of the current life.
   */
  [ServerInternalEventName.PlayerWeaponShotCheck]: (player: IPlayer, shot: IPlayerWeaponShotCheck) => void;
  /** Fires after each shot of a weapon the server gave, on platforms with `capabilities.combat.weaponClipReport`. */
  [ServerInternalEventName.PlayerWeaponClip]: (player: IPlayer, clip: IPlayerWeaponClip) => void;
  [ServerInternalEventName.PlayerConnected]: (player: IPlayer) => void;
  [ServerInternalEventName.PlayerDisconnected]: (player: IPlayer) => void;
  [ServerInternalEventName.PlayerQuit]: (
    player: IPlayer,
    exitType: string,
    reason: string,
    snapshot?: IPlayerQuitSnapshot,
  ) => void;
  /**
   * `reason` is the weapon or death-cause hash (`WEAPON_FALL`, ...); 0 when the cause is unknown.
   * A player left at zero health (a script set it, a hit took the last point) dies too, with no killer.
   */
  [ServerInternalEventName.PlayerDeath]: (player: IPlayer, reason: number, killer: IPlayer | null) => void;
  /**
   * Damage that has been applied. VIMP servers with `playerDamageApplied` report actual health
   * and armour losses through this event, without `context`.
   */
  [ServerInternalEventName.PlayerDamage]: (
    player: IPlayer,
    healthLoss: number,
    armourLoss: number,
    attacker?: IPlayer | null,
    context?: IPlayerDamageContext,
  ) => void;
  /**
   * Fires before damage is applied, on platforms with `capabilities.combat.damageRequest`.
   * Subscribe unconditionally at startup: where the mechanism is missing the event never fires.
   * On VIMP, while it has listeners, damage applies right after the handlers have answered instead
   * of at once, and the calculated damage applies if they block for longer than one second.
   */
  [ServerInternalEventName.PlayerDamageRequest]: (victim: IPlayer, request: IPlayerDamageRequest) => void;
  [ServerInternalEventName.PlayerEnterVehicle]: (player: IPlayer, vehicle: IVehicle, seat: number) => void;
  [ServerInternalEventName.PlayerExitVehicle]: (player: IPlayer, vehicle: IVehicle) => void;
  /** The vehicle was wrecked and stays registered. Fires on RAGE:MP and VIMP builds with health sync only. */
  [ServerInternalEventName.VehicleDeath]: (vehicle: IVehicle) => void;
  [ServerInternalEventName.PlayerEnteredColshape]: (player: IPlayer, colshape: IColshape) => void;
  [ServerInternalEventName.PlayerLeftColshape]: (player: IPlayer, colshape: IColshape) => void;
  [ServerInternalEventName.PlayerDimensionChange]: (
    player: IPlayer,
    oldDimension: number,
    newDimension: number,
  ) => void;
  [ServerInternalEventName.EntityCreated]: (object: IBaseObject) => void;
  [ServerInternalEventName.EntityDestroyed]: (object: IBaseObject) => void;
  /** Fires only on platforms with `capabilities.peds.controllerChange`. */
  [ServerInternalEventName.PedControllerChange]: (
    ped: IPed,
    controller: IPlayer | null,
    oldController: IPlayer | null,
  ) => void;
  /**
   * The player's script animation or scenario ended by itself: a one-shot clip ran out, the player moved,
   * fell, died or got into a vehicle, or the game never showed it. `stopAnimation`, `stopScenario` and a
   * newer animation do not fire it. Fires where the platform reports it (VIMP), otherwise never.
   */
  [ServerInternalEventName.PlayerAnimationEnd]: (
    player: IPlayer,
    kind: PlayerAnimationKind,
    reason: PlayerAnimationEndReason,
  ) => void;
  /**
   * A player hung by `attachTo` dropped off: `detach()` (`script`), the parent left (`parentDestroyed`),
   * or one of them changed dimension (`dimension`).
   */
  [ServerInternalEventName.PlayerDetached]: (
    player: IPlayer,
    parent: IPlayer | null,
    reason: PlayerDetachReason,
  ) => void;
  /**
   * The driver's game hitched `trailer` to `cab` on its own (backing onto a trailer, a tow hook); it is now
   * a server hitch. `setTrailer` does not fire it. Fires where the platform reports it (VIMP), otherwise never.
   */
  [ServerInternalEventName.VehicleTrailerAttached]: (
    trailer: IVehicle,
    cab: IVehicle | null,
    kind: VehicleHitchKind,
  ) => void;
  /** A hitch ended; `physics` and `failed` mean the game lost the pair, never for a forced hitch. */
  [ServerInternalEventName.VehicleTrailerDetached]: (
    trailer: IVehicle,
    cab: IVehicle | null,
    reason: VehicleTrailerDetachReason,
  ) => void;
}

export type PlayerDetachReason = "script" | "parentDestroyed" | "dimension";

export type PlayerAnimationKind = "animation" | "scenario";

/** `failed`: the game never showed it, for example an unknown scenario. */
export type PlayerAnimationEndReason = "finished" | "interrupted" | "failed";

/** Result of handing an event to the platform for one client; `ok` means accepted for delivery, not received. */
export type ClientEmitResult = { ok: true } | { ok: false; reason: string };
