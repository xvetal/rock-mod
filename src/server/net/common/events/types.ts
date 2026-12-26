import {
  type IBaseObject,
  type IColshape,
  type IConnectionSecurity,
  type IPlayer,
  type IVehicle,
} from "../../../entities";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";

/** A pending connection, not a player. Only the host can admit it. */
export interface IPlayerConnection extends IConnectionSecurity {
  /** Requested name, possibly empty until the host assigns a name. */
  readonly name: string;
  /** RockSandbox ABI 62: override the first public name, or use "" for Player <id>. */
  readonly setName: (name: string) => void;
  /** Peer address without a port. */
  readonly ip: string;
  /** Client-owned profile identifier, not proof of account ownership. */
  readonly profileId: string;
  /** Deny entry immediately. The first decision wins. */
  readonly reject: (reason: string) => void;
  /** Initial position in SDK Z-up coordinates. */
  readonly setPosition: (position: Pick<IVector3D, "x" | "y" | "z">) => void;
  readonly setHeading: (heading: number) => void;
  readonly setDimension: (dimension: number) => void;
  /** Initial health must be an integer from 1 to 100. */
  readonly setHealth: (health: number) => void;
  /** Initial armour must be an integer from 0 to 100. */
  readonly setArmour: (armour: number) => void;
  /** Initial movement lock; does not disarm the player. Defaults to false. */
  readonly freezePosition: (frozen: boolean) => void;
  /** Prevent outgoing and incoming weapon damage. Defaults to false. */
  readonly setPassiveMode: (enabled: boolean) => void;
  /** Use the server's starting loadout or spawn without any weapons or ammunition. */
  readonly setLoadout: (loadout: "default" | "empty") => void;
}

/** Frozen final values in SDK coordinates, supplied by platforms with historical exit state. */
export interface IPlayerQuitSnapshot {
  readonly id: number;
  readonly health: number;
  readonly weaponAmmo: number;
  readonly position: Readonly<Pick<IVector3D, "x" | "y" | "z">>;
  readonly heading: number;
  readonly dimension: number;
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

// Keep the event map keyed by string literals so on/off/emit accept the same names.
export const ServerInternalEventName = {
  PlayerWeaponShot: "rm::playerWeaponShot",
  PlayerWeaponShotCheck: "rm::playerWeaponShotCheck",
  PlayerConnecting: "rm::playerConnecting",
  PlayerConnected: "rm::playerConnected",
  PlayerDisconnected: "rm::playerDisconnected",
  PlayerQuit: "rm::playerQuit",
  PlayerDeath: "rm::playerDeath",
  PlayerDamage: "rm::playerDamage",
  PlayerDamageRequest: "rm::playerDamageRequest",
  PlayerEnterVehicle: "rm::playerEnterVehicle",
  PlayerExitVehicle: "rm::playerExitVehicle",
  PlayerEnteredColshape: "rm::playerEnteredColshape",
  PlayerLeftColshape: "rm::playerLeftColshape",
  PlayerDimensionChange: "rm::playerDimensionChange",
  EntityCreated: "rm::entityCreated",
  EntityDestroyed: "rm::entityDestroyed",
} as const;

export interface IServerInternalEvents {
  /** Fires only on platforms with `capabilities.combat.weaponShot`. */
  [ServerInternalEventName.PlayerWeaponShot]: (player: IPlayer, context: IPlayerWeaponShot) => void;
  /**
   * Fires for every shot the server checked, on platforms with `capabilities.combat.weaponShotCheck`.
   * On VIMP only for weapons the server gave, and only for shots of the current life.
   */
  [ServerInternalEventName.PlayerWeaponShotCheck]: (player: IPlayer, shot: IPlayerWeaponShotCheck) => void;
  /** RockSandbox waits for all checks before spawning. A throw or rejection denies this attempt. */
  [ServerInternalEventName.PlayerConnecting]: (connection: IPlayerConnection) => void | Promise<void>;
  [ServerInternalEventName.PlayerConnected]: (player: IPlayer) => void;
  [ServerInternalEventName.PlayerDisconnected]: (player: IPlayer) => void;
  [ServerInternalEventName.PlayerQuit]: (
    player: IPlayer,
    exitType: string,
    reason: string,
    snapshot?: IPlayerQuitSnapshot,
  ) => void;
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
  [ServerInternalEventName.PlayerEnteredColshape]: (player: IPlayer, colshape: IColshape) => void;
  [ServerInternalEventName.PlayerLeftColshape]: (player: IPlayer, colshape: IColshape) => void;
  [ServerInternalEventName.PlayerDimensionChange]: (
    player: IPlayer,
    oldDimension: number,
    newDimension: number,
  ) => void;
  [ServerInternalEventName.EntityCreated]: (object: IBaseObject) => void;
  [ServerInternalEventName.EntityDestroyed]: (object: IBaseObject) => void;
}

/** Result of handing an event to the platform for one client; `ok` means accepted for delivery, not received. */
export type ClientEmitResult = { ok: true } | { ok: false; reason: string };
