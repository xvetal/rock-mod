import { type IEntity, type IEntityOptions } from "../entity/IEntity";
import { type IVehicle } from "../vehicle/IVehicle";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { type IServerToClientEvents } from "../../../../shared";
import { type ClientEmitResult } from "../../../net/common/events/types";
import { type IClientRPCList } from "../../../../shared/net/common/rpc/types";

export interface ICustomization {
  gender: boolean;
  shapeFirst: number;
  shapeSecond: number;
  shapeThird: number;
  skinFirst: number;
  skinSecond: number;
  skinThird: number;
  shapeMix: number;
  skinMix: number;
  thirdMix: number;
  eyeColor: number;
  hairColor: number;
  highlightColor: number;
  faceFeatures: number[];
}

/** Clothes in a component slot 0-11; palette 0-3. */
export interface IPlayerClothes {
  drawable: number;
  texture?: number;
  palette?: number;
}

/** Prop at an anchor 0-12; drawable -1 takes it off. */
export interface IPlayerProp {
  drawable: number;
  texture?: number;
}

/** Freemode head blend: heads and skins 0-45, mixes 0-1. */
export interface IPlayerHeadBlend {
  shapeFirst: number;
  shapeSecond: number;
  shapeThird: number;
  skinFirst: number;
  skinSecond: number;
  skinThird: number;
  shapeMix: number;
  skinMix: number;
  thirdMix: number;
}

/** Head overlay variant (255 shows none), opacity 0-1 and palette colours 0-63. */
export interface IPlayerHeadOverlay {
  index: number;
  opacity?: number;
  firstColor?: number;
  secondColor?: number;
}

/** Tattoo or other decoration; names are hashed like `GET_HASH_KEY`. */
export interface IPlayerDecoration {
  collection: number | string;
  overlay: number | string;
}

/**
 * Appearance change: a missing key stays as it is, `null` gives the slot back to the model's look,
 * `decorations` replaces the whole list. Omitted numbers in an entry are 0, opacity 1.
 */
export interface IPlayerAppearanceChange {
  clothes?: Record<number, IPlayerClothes | null>;
  props?: Record<number, IPlayerProp | null>;
  headBlend?: Partial<IPlayerHeadBlend> | null;
  /** Face feature 0-19 to scale -1..1. */
  faceFeatures?: Record<number, number | null>;
  headOverlays?: Record<number, IPlayerHeadOverlay | null>;
  /** Eye colour 0-31. */
  eyeColor?: number | null;
  hairColor?: { color: number; highlight: number } | null;
  decorations?: IPlayerDecoration[];
}

/** How an attached player sits on its parent. */
export interface IPlayerAttachOptions {
  /** Collide with the world while attached; default `false`. */
  collision?: boolean;
  /** Keep the given rotation instead of following the bone's turns; default `true`. */
  fixedRotation?: boolean;
}

export interface IPlayerOptions extends IEntityOptions {}

export interface IWeaponDamageProfile {
  readonly baseDamage: number;
  readonly maxRange: number;
  readonly minHitIntervalMs: number;
  readonly armorPenetration: number;
  readonly multipliers: Readonly<{ torso: number; head: number; arms: number; legs: number }>;
}

export interface IWeaponState {
  readonly weapon: number;
  readonly ammoInClip: number;
  readonly ammo: number;
  readonly capacity: number;
  readonly owned: boolean;
  readonly revision: bigint;
}

/** A player's state from one read of the platform: the values agree with each other. Frozen. */
export interface IPlayerSnapshot {
  readonly position: Readonly<Pick<IVector3D, "x" | "y" | "z">>;
  readonly heading: number;
  readonly health: number;
  readonly isDead: boolean;
  /**
   * The last command this state includes, as numbered by `RockMod.commands`: it reflects a
   * command once this is at least its number. `0n` where commands apply at once.
   */
  readonly appliedCommands: bigint;
}

/**
 * Reads a snapshot from separate getters, for platforms where state cannot change between
 * reads in one synchronous call and commands apply at once.
 */
export function readPlayerSnapshot(
  player: Pick<IPlayer, "position" | "heading" | "health" | "isDead">,
): IPlayerSnapshot {
  const { x, y, z } = player.position;
  return Object.freeze({
    position: Object.freeze({ x, y, z }),
    heading: player.heading,
    health: player.health,
    isDead: player.isDead,
    appliedCommands: 0n,
  });
}

export interface IPlayer extends IEntity {
  /**
   * Position, heading, health and death read together, with the commands they include. Separate
   * getters may read different server states where the platform publishes state on another thread
   * (RockSandbox), so read what must agree, such as a state to save, through one snapshot.
   */
  snapshot(): IPlayerSnapshot;
  get name(): string;
  get socialClub(): string;
  /** Rockstar account id; an empty string means the platform does not report it. Reported by the client, not verified. */
  get rgscId(): string;
  get heading(): number;
  get health(): number;
  get armour(): number;
  get isDead(): boolean;
  /** Automatic respawn policy. Throws where unsupported. Check `capabilities.combat.autoRespawn` first. */
  get autoRespawn(): boolean;
  /** Player-vs-player collision policy. Throws where `capabilities.players.collisionWithPlayers` is `false`. */
  get collisionWithPlayers(): boolean;
  /** Damage protection set by `setInvincible`. Throws where `capabilities.players.invincible` is `false`. */
  get invincible(): boolean;
  /** Health regeneration multiplier (`0` turns it off), or `null` where the server does not control it. */
  get healthRecharge(): number | null;
  /** Throws where `capabilities.players.collision` is `false`. */
  get collisionEnabled(): boolean;
  /** Applied by the player's client on VIMP and RAGE; resets on reconnect. Other players still collide with the ped. */
  setCollision(enabled: boolean, keepPhysics: boolean): void;
  /** Throws where `capabilities.players.freeze` is `false`. */
  get frozen(): boolean;
  /** Player address; an empty string means the platform does not report it, so never group or ban by it. */
  get ip(): string;
  /** Hardware serial; an empty string means the platform does not report it. */
  get serial(): string;
  get vehicle(): IVehicle | null;
  /** Server-side seat: driver 0, passengers from 1, `VehicleSeat.NONE` when on foot. */
  get seat(): number;
  get weapon(): number;
  get weaponAmmo(): number;
  get eyeColor(): number;
  get streamedPlayers(): IPlayer[];
  emitEvent<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult | void;
  emitRPC<K extends keyof IClientRPCList>(
    rpcName: K,
    ...args: Parameters<IClientRPCList[K]>
  ): Promise<ReturnType<IClientRPCList[K]>>;
  spawn(position: IVector3D): void;
  setName(name: string): void;
  setHeading(value: number): void;
  setHealth(value: number): void;
  /**
   * Queue a respawn policy change. Throws where unsupported.
   * Call only when `capabilities.combat.autoRespawn` is `true`.
   */
  setAutoRespawn(enabled: boolean): void;
  /**
   * Lets other players and the vehicles they drive pass through this player and the vehicle it drives.
   * Applied by clients on VIMP and RAGE; resets on reconnect.
   */
  setCollisionWithPlayers(enabled: boolean): void;
  /**
   * Blocks all damage to the player: on the server where `capabilities.combat.invincible` is `true` (VIMP),
   * otherwise held by the player's own client (RAGE), so not for anti-cheat. Throws where
   * `capabilities.players.invincible` is `false`.
   */
  setInvincible(enabled: boolean): void;
  /** Alpha every client sees, 0-255 (255 = opaque); resets on reconnect. */
  get alpha(): number;
  setAlpha(alpha: number): void;
  /**
   * Starts a scenario (`WORLD_HUMAN_*`) where the player stands, seen by players who stream in later too.
   * `false` in a vehicle, when dead or where the platform cannot; `stopAnimation` and `playAnimation` end it.
   */
  playScenario(name: string): boolean;
  stopScenario(): void;
  /** Scenario started by `playScenario` and not yet ended, or `null`. */
  get scenario(): string | null;
  /** Held by the player's own client on VIMP and RAGE, so not for arrests or anti-cheat; resets on reconnect. */
  freezePosition(frozen: boolean): void;
  /** Movement clip set (walk style, crouch) every client shows, also after stream-in and respawn; `null` = game default. */
  get movementClipset(): string | null;
  /** Strafe clip set (aiming movement), or `null` for the game default. */
  get strafeClipset(): string | null;
  /**
   * Sets the movement clip set and, when given, the strafe one; `null` gives them back to the game.
   * `strafe` left out keeps the current strafe clip set. Clients load the clip sets themselves.
   */
  setMovementClipset(name: string | null, strafe?: string | null): void;
  /**
   * Hangs this player on `parent`'s ped bone: every client shows it there, also after stream-in.
   * `false` for itself, a parent in another dimension, or a chain (either side already carries or hangs).
   */
  attachTo(
    parent: IPlayer,
    bone: number,
    offset: IVector3D,
    rotation: IVector3D,
    options?: IPlayerAttachOptions,
  ): boolean;
  /** Drops the player off its parent where it stands; `false` when not attached. */
  detach(): boolean;
  /** Player this one hangs on, or `null`. */
  get attachedTo(): IPlayer | null;
  setArmour(value: number): void;
  /** Sets the exact total ammunition of the weapon (clip included); it does not add to the current amount. */
  setWeaponAmmo(weapon: string, ammo: number): void;
  /** Ends with exactly `ammo` of the weapon (clip included), whatever ammunition of its type the player had. */
  giveWeapon(weapon: string, ammo: number): void;
  removeWeapon(weapon: string): void;
  /** Takes every weapon and its ammunition. */
  removeAllWeapons(): void;
  /** Sets the tint index of an owned weapon; `false` when it is not owned or the platform cannot do it. */
  setWeaponTint(weapon: string | number, tint: number): boolean;
  /**
   * Total ammunition of an owned weapon (clip included), or `null` when it is not owned or the
   * platform does not report it. Weapons are names (`"weapon_pistol"`) or hashes.
   */
  getWeaponAmmo(weapon: string | number): number | null;
  /** Rounds in the clip of an owned weapon, or `null` when it is not owned or the platform does not report it. */
  getWeaponClip(weapon: string | number): number | null;
  /**
   * Sets the rounds in the clip of an owned weapon, never above its total ammunition; the total does
   * not change. `false` when it is not owned or the platform cannot do it.
   */
  setWeaponClip(weapon: string | number, clip: number): boolean;
  /** Puts an owned weapon in hand; `false` when it is not owned or the platform cannot do it. */
  setCurrentWeapon(weapon: string | number): boolean;
  /** Attaches a component (`"COMPONENT_..."` or hash) to an owned weapon; `false` when not applied. */
  giveWeaponComponent(weapon: string | number, component: string | number): boolean;
  /** Detaches a component from an owned weapon; `false` when not applied. */
  removeWeaponComponent(weapon: string | number, component: string | number): boolean;
  /** Sets the health regeneration multiplier (finite, `>= 0`); `false` when not applied. */
  setHealthRecharge(multiplier: number): boolean;
  /** `player` hears this player's voice at any distance, on top of proximity voice; throws where the platform cannot. */
  enableVoiceTo(player: IPlayer): void;
  disableVoiceTo(player: IPlayer): void;
  /** Server-side voice block: nobody hears this player, whatever its client sends. */
  readonly voiceMuted: boolean;
  setVoiceMuted(muted: boolean): void;
  /** Server-side deafness: this player hears nobody, proximity and `enableVoiceTo` links alike. */
  readonly voiceDeafened: boolean;
  setVoiceDeafened(deafened: boolean): void;
  /** Seats the player; `seat` uses the server-side numbering of `seat`, driver by default. */
  putIntoVehicle(vehicle: IVehicle, seat?: number): void;
  ejectFromVehicle(): void;
  /**
   * Applies the change at once where the platform can, so other players never see it half done;
   * the server keeps it for players who stream in later. `false` when refused.
   */
  setAppearance(change: IPlayerAppearanceChange): boolean;
  /** A model change drops clothes, head and decorations; `appearance` goes on the new model in the same step. */
  setModel(model: string, appearance?: IPlayerAppearanceChange): void;
  /** `false` when refused. */
  setDecoration(collection: number | string, overlay: number | string): boolean;
  removeDecoration(collection: number | string, overlay: number | string): boolean;
  clearDecorations(): boolean;
  setCustomization(data: ICustomization): void;
  setHeadOverlay(overlayID: number, index: number, opacity: number, firstColor: number, secondColor: number): void;
  setEyeColor(colorID: number): void;
  setProp(propID: number, drawableID: number, textureID: number): void;
  setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void;
  setHairColor(colorID: number, highlightColorID: number): void;
  kick(reason?: string): void;
  playAnimation(dictionary: string, name: string, speed: number, flag: number): void;
  stopAnimation(): void;
  removeFromVehicle(): void;
}
