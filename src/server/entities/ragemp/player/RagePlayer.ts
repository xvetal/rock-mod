import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type ICustomization,
  type IPlayer,
} from "../../common/player/IPlayer";
import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { RockMod } from "../../../RockMod";
import { type RageVehicle } from "../vehicle/RageVehicle";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type IServerToClientEvents, type Vector3D } from "../../../../shared";
import { type IClientRPCList } from "../../../../shared/net/common/rpc/types";
import { type ClientEmitResult, ServerInternalEventName } from "../../../net/common/events/types";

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
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.PlayerDimensionChange, this, previous, current);
    }
  }

  public get socialClub(): string {
    return this.mpEntity.socialClub;
  }

  public get isSecure(): boolean {
    return false;
  }

  public get verifiedId(): string | null {
    return null;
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

  public get collisionEnabled(): boolean {
    throw new Error("Not implemented: RagePlayer.collisionEnabled");
  }

  public setCollision(_enabled: boolean, _keepPhysics: boolean): void {
    throw new Error("Not implemented: RagePlayer.setCollision");
  }

  public get frozen(): boolean {
    throw new Error("Not implemented: RagePlayer.frozen");
  }

  public freezePosition(_frozen: boolean): void {
    throw new Error("Not implemented: RagePlayer.freezePosition");
  }

  public get invincible(): boolean {
    throw new Error("Not implemented: RagePlayer.invincible");
  }

  public setInvincible(_enabled: boolean): void {
    throw new Error("Not implemented: RagePlayer.setInvincible");
  }

  /** The RAGE server has no regeneration control; the client native is up to scripts. */
  public get healthRecharge(): number | null {
    return null;
  }

  public setHealthRecharge(_multiplier: number): boolean {
    return false;
  }

  public get collisionWithPlayers(): boolean {
    throw new Error("Not implemented: RagePlayer.collisionWithPlayers");
  }

  public setCollisionWithPlayers(_enabled: boolean): void {
    throw new Error("Not implemented: RagePlayer.setCollisionWithPlayers");
  }

  public get isDead(): boolean {
    return this.mpEntity.health <= 0;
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
    return this.mpEntity.spawn(new mp.Vector3(position));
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

  public setHealth(value: number): void {
    this.mpEntity.health = MathClamp(value, 0, 100);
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

  public enableVoiceTo(player: RagePlayer): void {
    const mpPlayer = mp.players.at(player.id);
    return this.mpEntity.enableVoiceTo(mpPlayer);
  }

  public disableVoiceTo(player: RagePlayer): void {
    const mpPlayer = mp.players.at(player.id);
    return this.mpEntity.disableVoiceTo(mpPlayer);
  }

  public putIntoVehicle(vehicle: RageVehicle, seat?: number): void {
    const mpVehicle = mp.vehicles.at(vehicle.id);
    return this.mpEntity.putIntoVehicle(mpVehicle, seat || 0);
  }

  public ejectFromVehicle(): void {
    return this.mpEntity.removeFromVehicle();
  }

  public getAppearance(): never {
    throw new Error("Not implemented: RagePlayer.getAppearance");
  }

  public setAppearance(): never {
    throw new Error("Not implemented: RagePlayer.setAppearance");
  }

  public resetAppearance(): never {
    throw new Error("Not implemented: RagePlayer.resetAppearance");
  }

  public setHeadBlendData(): never {
    throw new Error("Not implemented: RagePlayer.setHeadBlendData");
  }

  public setFaceFeature(): never {
    throw new Error("Not implemented: RagePlayer.setFaceFeature");
  }

  public setHeadOverlayColor(): never {
    throw new Error("Not implemented: RagePlayer.setHeadOverlayColor");
  }

  public clearProp(): never {
    throw new Error("Not implemented: RagePlayer.clearProp");
  }

  public setDecoration(): never {
    throw new Error("Not implemented: RagePlayer.setDecoration");
  }

  public removeDecoration(): never {
    throw new Error("Not implemented: RagePlayer.removeDecoration");
  }

  public clearDecorations(): never {
    throw new Error("Not implemented: RagePlayer.clearDecorations");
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
      [...faceFeatures],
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
    return this.mpEntity.playAnimation(dictionary, name, speed, flag);
  }

  public stopAnimation(): void {
    return this.mpEntity.stopAnimation();
  }

  public removeFromVehicle(): void {
    return this.mpEntity.removeFromVehicle();
  }
}
