import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type ICustomization,
  type IPlayer,
  type IPlayerAttachOptions,
  type IPlayerSnapshot,
  readPlayerSnapshot,
} from "../../common/player/IPlayer";
import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { RockMod } from "../../../RockMod";
import { type RageVehicle } from "../vehicle/RageVehicle";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type IServerToClientEvents, type Vector3D } from "../../../../shared";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { type IClientRPCList } from "../../../../shared/net/common/rpc/types";
import { type ClientEmitResult, ServerInternalEventName } from "../../../net/common/events/types";
import { PLAYER_CONTROL_META } from "../../../../shared/internal/playerControlMeta";
import {
  PLAYER_CLIPSET_META,
  PLAYER_SCENARIO_META,
  isClipsetName,
  readPlayerClipset,
  toEntityAlpha,
} from "../../../../shared/internal/entityPresentationMeta";
import { ragePlayerAttachments } from "./RagePlayerAttachments";

interface IRagePlayerOptions extends IRageEntityOptions<PlayerMp> {}

const WEAPON_UNARMED = 0xa2719263;

/** Typed as `number[]`, but RAGE returns a `{ [hash]: ammo }` object; both shapes are accepted. */
type RageOwnedWeapons = readonly number[] | Readonly<Record<string, number>>;

const toHash = (value: string | number): number => (typeof value === "number" ? value : mp.joaat(value)) >>> 0;

export class RagePlayer extends RageEntity<PlayerMp> implements IPlayer {
  public get name(): string {
    return this.mpEntity.name;
  }

  /** RAGE has no dimension event of its own; the change is reported from here. */
  public override setDimension(value: number): void {
    const previous = this.dimension;
    super.setDimension(value);
    const current = this.dimension;
    if (current !== previous) {
      ragePlayerAttachments.onDimensionChange(this);
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.PlayerDimensionChange, this, previous, current);
    }
  }

  public get socialClub(): string {
    return this.mpEntity.socialClub;
  }

  public get rgscId(): string {
    return this.mpEntity.rgscId;
  }

  public get heading(): number {
    return this.mpEntity.heading;
  }

  public get health(): number {
    return this.mpEntity.health;
  }

  public get armour(): number {
    return this.mpEntity.armour;
  }

  public get autoRespawn(): boolean {
    throw new Error("Not implemented: RagePlayer.autoRespawn");
  }

  public get clientTransformEnabled(): boolean {
    throw new Error("Not implemented: RagePlayer.clientTransformEnabled");
  }

  public setClientTransformEnabled(_enabled: boolean): void {
    throw new Error("Not implemented: RagePlayer.setClientTransformEnabled");
  }

  // RAGE has no server API for these; the client adapter applies the player variables with natives.
  public get collisionEnabled(): boolean {
    return !this._hasControlVariable(PLAYER_CONTROL_META.collisionDisabled);
  }

  public setCollision(enabled: boolean, keepPhysics: boolean): void {
    this._setControlVariable(
      PLAYER_CONTROL_META.collisionDisabled,
      enabled ? null : { keepPhysics: keepPhysics === true },
    );
  }

  public get frozen(): boolean {
    return this._hasControlVariable(PLAYER_CONTROL_META.frozen);
  }

  public freezePosition(frozen: boolean): void {
    this._setControlVariable(PLAYER_CONTROL_META.frozen, frozen ? true : null);
  }

  // The RAGE server cannot block damage: the player's own client holds the protection.
  public get invincible(): boolean {
    return this._hasControlVariable(PLAYER_CONTROL_META.invincible);
  }

  public setInvincible(enabled: boolean): void {
    this._setControlVariable(PLAYER_CONTROL_META.invincible, enabled ? true : null);
  }

  public get alpha(): number {
    return toEntityAlpha(this.mpEntity.alpha);
  }

  public setAlpha(alpha: number): void {
    this.mpEntity.alpha = toEntityAlpha(alpha);
  }

  // RAGE has no server clip sets: streamed clients load and apply the synced ones, also after stream-in.
  public get movementClipset(): string | null {
    return readPlayerClipset(this.mpEntity.getVariable(PLAYER_CLIPSET_META)).move;
  }

  public get strafeClipset(): string | null {
    return readPlayerClipset(this.mpEntity.getVariable(PLAYER_CLIPSET_META)).strafe;
  }

  public setMovementClipset(name: string | null, strafe?: string | null): void {
    if ((name !== null && !isClipsetName(name)) || (strafe && !isClipsetName(strafe))) {
      console.warn(`[rock-mod] Clip set "${String(name)}"/"${String(strafe)}" refused for player ${this.id}: bad name`);
      return;
    }
    const current = readPlayerClipset(this.mpEntity.getVariable(PLAYER_CLIPSET_META));
    const next = { move: name, strafe: strafe === undefined ? current.strafe : strafe };
    if (next.move === current.move && next.strafe === current.strafe) return;
    this.mpEntity.setVariable(PLAYER_CLIPSET_META, next.move === null && next.strafe === null ? null : next);
  }

  public attachTo(
    parent: IPlayer,
    bone: number,
    offset: IVector3D,
    rotation: IVector3D,
    options?: IPlayerAttachOptions,
  ): boolean {
    return ragePlayerAttachments.attach(this, parent, bone, offset, rotation, options);
  }

  public detach(): boolean {
    return ragePlayerAttachments.detach(this, "script");
  }

  public get attachedTo(): IPlayer | null {
    return ragePlayerAttachments.parentOf(this);
  }

  // RAGE has no server scenarios: clients start the synced one, including for players streaming in later.
  public get scenario(): string | null {
    const value: unknown = this.mpEntity.getVariable(PLAYER_SCENARIO_META);
    return typeof value === "string" && value !== "" ? value : null;
  }

  public playScenario(name: string): boolean {
    const scenario = typeof name === "string" ? name.trim().toUpperCase() : "";
    let refusal: string | null = null;
    if (scenario === "") refusal = "empty name";
    else if (this.mpEntity.vehicle) refusal = "in a vehicle";
    else if (this.isDead) refusal = "dead";
    if (refusal !== null) {
      console.warn(`[rock-mod] Scenario "${name}" refused for player ${this.id}: ${refusal}`);
      return false;
    }
    this.mpEntity.setVariable(PLAYER_SCENARIO_META, scenario);
    return true;
  }

  public stopScenario(): void {
    if (this.scenario !== null) this.mpEntity.setVariable(PLAYER_SCENARIO_META, null);
  }

  /** The RAGE server has no regeneration control; the client native is up to scripts. */
  public get healthRecharge(): number | null {
    return null;
  }

  public setHealthRecharge(_multiplier: number): boolean {
    return false;
  }

  public get collisionWithPlayers(): boolean {
    return !this._hasControlVariable(PLAYER_CONTROL_META.noPlayerCollision);
  }

  public setCollisionWithPlayers(enabled: boolean): void {
    this._setControlVariable(PLAYER_CONTROL_META.noPlayerCollision, enabled ? null : true);
  }

  private _hasControlVariable(key: string): boolean {
    const value: unknown = this.mpEntity.getVariable(key);
    return value !== null && value !== undefined;
  }

  // The default state is `null`, which clients read as unset.
  private _setControlVariable(key: string, value: unknown): void {
    if (value !== null || this._hasControlVariable(key)) this.mpEntity.setVariable(key, value);
  }

  public get isDead(): boolean {
    return this.mpEntity.health <= 0;
  }

  public snapshot(): IPlayerSnapshot {
    return readPlayerSnapshot(this);
  }

  public get ip(): string {
    return this.mpEntity.ip;
  }

  public get serial(): string {
    return this.mpEntity.serial;
  }

  public get vehicle(): RageVehicle | null {
    const mpVehicle = this.mpEntity.vehicle;
    if (!mpVehicle) {
      return null;
    }

    return RockMod.instance.vehicles.getByID(mpVehicle.id) as RageVehicle;
  }

  public get seat(): number {
    return this.mpEntity.seat;
  }

  public get weapon(): number {
    return this.mpEntity.weapon;
  }

  public get weaponAmmo(): number {
    return this.mpEntity.weaponAmmo;
  }

  public get eyeColor(): number {
    return this.mpEntity.eyeColor;
  }

  public get streamedPlayers(): RagePlayer[] {
    const players: RagePlayer[] = [];

    for (const mpEntity of this.mpEntity.streamedPlayers) {
      players.push(RockMod.instance.players.getByID(mpEntity.id) as RagePlayer);
    }

    return players;
  }

  public constructor(options: IRagePlayerOptions) {
    super(options);
  }

  public emitEvent<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult | void {
    return RockMod.instance.net.events.emitClient(this, eventName, ...args);
  }

  public emitRPC<K extends keyof IClientRPCList>(
    rpcName: K,
    ...args: Parameters<IClientRPCList[K]>
  ): Promise<ReturnType<IClientRPCList[K]>> {
    return RockMod.instance.net.rpc.emitClient(this, rpcName, ...args);
  }

  public spawn(position: Vector3D): void {
    this.mpEntity.spawn(new mp.Vector3(position));
    RagePlayer.onSpawned?.(this);
  }

  public setName(name: string): void {
    this.mpEntity.name = name;
  }

  public setHeading(value: number): void {
    this.mpEntity.heading = value;
  }

  public setAutoRespawn(_enabled: boolean): void {
    throw new Error("Not implemented: RagePlayer.setAutoRespawn");
  }

  /** @internal Set by `RagePlayersManager`: a death at zero health is reported from there. */
  public static onHealthSet: ((player: RagePlayer) => void) | null = null;

  /** @internal Set by `RagePlayersManager`: a respawn ends the death episode even before health syncs. */
  public static onSpawned: ((player: RagePlayer) => void) | null = null;

  public setHealth(value: number): void {
    this.mpEntity.health = MathClamp(value, 0, 100);
    RagePlayer.onHealthSet?.(this);
  }

  public setArmour(value: number): void {
    this.mpEntity.armour = MathClamp(value, 0, 100);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    return this.mpEntity.setWeaponAmmo(mp.joaat(weapon), ammo);
  }

  public get passiveMode(): boolean {
    throw new Error("[Rage:server] RagePlayer.passiveMode: unsupported operation");
  }

  public setPassiveMode(_enabled: boolean): void {
    throw new Error("[Rage:server] RagePlayer.setPassiveMode: unsupported operation");
  }

  public equipWeapon(_weapon: string, _ammo: number, _damage?: IWeaponDamageProfile): bigint {
    throw new Error("[Rage:server] RagePlayer.equipWeapon: unsupported operation");
  }

  public addWeaponAmmo(_weapon: string, _ammo: number, _revision: bigint): void {
    throw new Error("[Rage:server] RagePlayer.addWeaponAmmo: unsupported operation");
  }

  public getWeaponState(_weapon: string): IWeaponState {
    throw new Error("[Rage:server] RagePlayer.getWeaponState: unsupported operation");
  }

  public giveWeapon(weapon: string, ammo: number): void {
    return this.mpEntity.giveWeapon(mp.joaat(weapon), ammo);
  }

  public removeWeapon(weapon: string): void {
    return this.mpEntity.removeWeapon(mp.joaat(weapon));
  }

  public removeAllWeapons(): void {
    this.mpEntity.removeAllWeapons();
  }

  /** The RAGE:MP server cannot tint weapons. */
  public setWeaponTint(_weapon: string | number, _tint: number): boolean {
    return false;
  }

  public getWeaponAmmo(weapon: string | number): number | null {
    const hash = toHash(weapon);
    if (!this._ownsWeapon(hash)) return null;
    return this.mpEntity.getWeaponAmmo(hash);
  }

  /** The RAGE server does not know the clip. */
  public getWeaponClip(_weapon: string | number): number | null {
    return null;
  }

  public setWeaponClip(_weapon: string | number, _clip: number): boolean {
    return false;
  }

  public setCurrentWeapon(weapon: string | number): boolean {
    const hash = toHash(weapon);
    if (!this._ownsWeapon(hash)) return false;
    this.mpEntity.weapon = hash;
    return true;
  }

  /** The RAGE server has no weapon component API. */
  public giveWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  public removeWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  /** Only weapons the server gave are known: one given by a client script does not count. */
  private _ownsWeapon(hash: number): boolean {
    if (hash === WEAPON_UNARMED) return true;
    const owned: RageOwnedWeapons | undefined = this.mpEntity.allWeapons;
    if (!owned) return false;
    const hashes: readonly (number | string)[] = Array.isArray(owned) ? owned : Object.keys(owned);
    return hashes.some((value) => Number(value) >>> 0 === hash);
  }

  /** Listener ids the script linked with `enableVoiceTo`. */
  private readonly _voiceScriptTargets = new Set<number>();

  /** Listener ids in proximity range, kept by `RagePlayersManager`. */
  private _voiceProximityTargets = new Set<number>();

  /** Listener ids actually linked through `mp` voice. */
  private readonly _voiceLinked = new Set<number>();

  private _voiceMuted = false;

  /** Ids of players that hear nobody: no speaker links its voice to them. */
  private static readonly _voiceDeafened = new Set<number>();

  public enableVoiceTo(player: RagePlayer): void {
    this._voiceScriptTargets.add(player.id);
    this._syncVoiceTo(player.id);
  }

  public disableVoiceTo(player: RagePlayer): void {
    this._voiceScriptTargets.delete(player.id);
    this._syncVoiceTo(player.id);
  }

  public get voiceMuted(): boolean {
    return this._voiceMuted;
  }

  /** RAGE has no server mute: every voice link of the player is dropped while muted. */
  public setVoiceMuted(muted: boolean): void {
    if (this._voiceMuted === muted) return;
    this._voiceMuted = muted;
    this._syncAllVoice();
  }

  public get voiceDeafened(): boolean {
    return RagePlayer._voiceDeafened.has(this.id);
  }

  /** RAGE has no server deafness: every link where this player listens is dropped while deafened. */
  public setVoiceDeafened(deafened: boolean): void {
    if (deafened === RagePlayer._voiceDeafened.has(this.id)) return;
    if (deafened) RagePlayer._voiceDeafened.add(this.id);
    else RagePlayer._voiceDeafened.delete(this.id);
    for (const speaker of RockMod.instance.players.iterator.all()) {
      if (speaker !== this && speaker instanceof RagePlayer) speaker._syncVoiceTo(this.id);
    }
  }

  /** @internal Called by `RagePlayersManager` with the listeners now in proximity range. */
  public setVoiceProximityTargets(targets: Set<number>): void {
    const previous = this._voiceProximityTargets;
    this._voiceProximityTargets = targets;
    previous.forEach((id) => {
      if (!targets.has(id)) this._syncVoiceTo(id);
    });
    targets.forEach((id) => {
      if (!previous.has(id)) this._syncVoiceTo(id);
    });
  }

  /** @internal A player left: its id may be reused, so every link to it is forgotten. */
  public forgetVoiceListener(id: number): void {
    this._voiceScriptTargets.delete(id);
    this._voiceProximityTargets.delete(id);
    this._voiceLinked.delete(id);
    RagePlayer._voiceDeafened.delete(id);
  }

  private _syncAllVoice(): void {
    const ids = new Set<number>([...this._voiceScriptTargets, ...this._voiceProximityTargets, ...this._voiceLinked]);
    ids.forEach((id) => this._syncVoiceTo(id));
  }

  private _syncVoiceTo(id: number): void {
    const wanted =
      !this._voiceMuted &&
      !RagePlayer._voiceDeafened.has(id) &&
      (this._voiceScriptTargets.has(id) || this._voiceProximityTargets.has(id));
    if (wanted === this._voiceLinked.has(id)) return;
    const mpPlayer = mp.players.at(id);
    if (!mpPlayer || !mp.players.exists(mpPlayer)) {
      this._voiceLinked.delete(id);
      return;
    }
    if (wanted) {
      this.mpEntity.enableVoiceTo(mpPlayer);
      this._voiceLinked.add(id);
    } else {
      this.mpEntity.disableVoiceTo(mpPlayer);
      this._voiceLinked.delete(id);
    }
  }

  public putIntoVehicle(vehicle: RageVehicle, seat?: number): void {
    const mpVehicle = mp.vehicles.at(vehicle.id);
    return this.mpEntity.putIntoVehicle(mpVehicle, seat || 0);
  }

  public ejectFromVehicle(): void {
    return this.mpEntity.removeFromVehicle();
  }

  public setCustomization(data: ICustomization): void {
    const {
      gender,
      shapeFirst,
      shapeSecond,
      shapeThird,
      skinFirst,
      skinSecond,
      skinThird,
      shapeMix,
      skinMix,
      thirdMix,
      eyeColor,
      hairColor,
      highlightColor,
      faceFeatures,
    } = data;

    return this.mpEntity.setCustomization(
      gender,
      shapeFirst,
      shapeSecond,
      shapeThird,
      skinFirst,
      skinSecond,
      skinThird,
      shapeMix,
      skinMix,
      thirdMix,
      eyeColor,
      hairColor,
      highlightColor,
      faceFeatures,
    );
  }

  public setHeadOverlay(
    overlayID: number,
    index: number,
    opacity: number,
    firstColor: number,
    secondColor: number,
  ): void {
    return this.mpEntity.setHeadOverlay(overlayID, [index, opacity, firstColor, secondColor]);
  }

  public setEyeColor(colorID: number): void {
    this.mpEntity.eyeColor = colorID;
  }

  public setProp(propID: number, drawableID: number, textureID: number): void {
    return this.mpEntity.setProp(propID, drawableID, textureID);
  }

  public setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void {
    return this.mpEntity.setClothes(componentID, drawableID, textureID, paletteID);
  }

  public setHairColor(colorID: number, highlightColorID: number): void {
    return this.mpEntity.setHairColor(colorID, highlightColorID);
  }

  public kick(reason?: string): void {
    return this.mpEntity.kick(reason ?? "");
  }

  public playAnimation(dictionary: string, name: string, speed: number, flag: number): void {
    this.stopScenario();
    return this.mpEntity.playAnimation(dictionary, name, speed, flag);
  }

  public stopAnimation(): void {
    this.stopScenario();
    return this.mpEntity.stopAnimation();
  }

  public removeFromVehicle(): void {
    return this.mpEntity.removeFromVehicle();
  }
}
