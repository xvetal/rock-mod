import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type ICustomization,
  type IPlayer,
  type IPlayerSnapshot,
  readPlayerSnapshot,
} from "../../common/player/IPlayer";
import { AltVEntity, type IAltVEntityOptions } from "../entity/AltVEntity";
import { type AltVVehicle } from "../vehicle/AltVVehicle";
import { VehicleSeat } from "../../common/vehicle/IVehicle";
import { RockMod } from "../../../RockMod";
import Player = AltVServer.Player;
import Vehicle = AltVServer.Vehicle;
import Vector3 = AltVShared.Vector3;
import hash = AltVShared.hash;
import { type IVector3D, type Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { type IAltVClientRPC } from "../../../net/altv/rpc/AltVRPCManager";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type IServerToClientEvents } from "../../../../shared";
import { type ClientEmitResult } from "../../../net/common/events/types";

interface AltVPlayerOptions extends IAltVEntityOptions<Player> {}

export class AltVPlayer extends AltVEntity<Player> implements IPlayer {
  public get name(): string {
    return this.mpEntity.name;
  }

  public get socialClub(): string {
    return this.mpEntity.socialClubName;
  }

  public get rgscId(): string {
    return this.mpEntity.socialID;
  }

  public get heading(): number {
    return this.mpEntity.headRot.z;
  }

  public get health(): number {
    return this.mpEntity.health;
  }

  public get armour(): number {
    return this.mpEntity.armour;
  }

  public get autoRespawn(): boolean {
    throw new Error("Not implemented: AltVPlayer.autoRespawn");
  }

  public get clientTransformEnabled(): boolean {
    throw new Error("Not implemented: AltVPlayer.clientTransformEnabled");
  }

  public setClientTransformEnabled(_enabled: boolean): void {
    throw new Error("Not implemented: AltVPlayer.setClientTransformEnabled");
  }

  public get collisionEnabled(): boolean {
    return this.mpEntity.collision;
  }

  /** alt:V applies entity collision on the server; `keepPhysics` has no counterpart there. */
  public setCollision(enabled: boolean, _keepPhysics: boolean): void {
    this.mpEntity.collision = enabled;
  }

  public get frozen(): boolean {
    return this.mpEntity.frozen;
  }

  public freezePosition(frozen: boolean): void {
    this.mpEntity.frozen = frozen;
  }

  public get invincible(): boolean {
    throw new Error("Not implemented: AltVPlayer.invincible");
  }

  public setInvincible(_enabled: boolean): void {
    throw new Error("Not implemented: AltVPlayer.setInvincible");
  }

  public get healthRecharge(): number | null {
    return null;
  }

  public setHealthRecharge(_multiplier: number): boolean {
    return false;
  }

  public get collisionWithPlayers(): boolean {
    throw new Error(
      "Not implemented: AltVPlayer.collisionWithPlayers (capabilities.players.collisionWithPlayers is false on alt:V)",
    );
  }

  public setCollisionWithPlayers(_enabled: boolean): void {
    throw new Error(
      "Not implemented: AltVPlayer.setCollisionWithPlayers (capabilities.players.collisionWithPlayers is false on alt:V)",
    );
  }

  public get isDead(): boolean {
    return this.mpEntity.isDead;
  }

  public snapshot(): IPlayerSnapshot {
    return readPlayerSnapshot(this);
  }

  public get ip(): string {
    return this.mpEntity.ip;
  }

  public get serial(): string {
    return this.mpEntity.hwidHash;
  }

  public get vehicle(): AltVVehicle | null {
    const mpVehicle = this.mpEntity.vehicle;
    if (!mpVehicle) {
      return null;
    }

    return RockMod.instance.vehicles.getByID(mpVehicle.id) as AltVVehicle;
  }

  public get seat(): number {
    // alt:V numbers seats from the driver at 1, and 0 means on foot.
    const seat = this.mpEntity.seat;
    return seat > 0 ? seat - 1 : VehicleSeat.NONE;
  }

  public get weapon(): number {
    return this.mpEntity.currentWeapon;
  }

  public get weaponAmmo(): number {
    return this.mpEntity.getAmmo(this.weapon);
  }

  public get eyeColor(): number {
    return this.mpEntity.getEyeColor();
  }

  public get streamedPlayers(): AltVPlayer[] {
    const players: AltVPlayer[] = [];

    for (const { entity } of this.mpEntity.streamedEntities) {
      if (entity instanceof Player) {
        players.push(RockMod.instance.players.getByID(entity.id) as AltVPlayer);
      }
    }

    return players;
  }

  public constructor(options: AltVPlayerOptions) {
    super(options);
  }

  public emitEvent<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult | void {
    return RockMod.instance.net.events.emitClient(this, eventName, ...args);
  }

  public emitRPC<K extends keyof IAltVClientRPC>(
    rpcName: K,
    ...args: Parameters<IAltVClientRPC[K]>
  ): Promise<ReturnType<IAltVClientRPC[K]>> {
    return RockMod.instance.net.rpc.emitClient(this, rpcName, ...args);
  }

  public spawn(position: Vector3D): void {
    return this.mpEntity.spawn(position);
  }

  public setName(name: string): void {
    throw new Error(`Not implemented (setName: ${name})`);
  }

  public setHeading(value: number): void {
    this.mpEntity.rot = new Vector3(0, 0, value);
  }

  public setAutoRespawn(_enabled: boolean): void {
    throw new Error("Not implemented: AltVPlayer.setAutoRespawn");
  }

  public setHealth(value: number): void {
    this.mpEntity.health = MathClamp(value, 0, 100);
  }

  public setArmour(value: number): void {
    this.mpEntity.armour = MathClamp(value, 0, 100);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    return this.mpEntity.setWeaponAmmo(weapon, ammo);
  }

  public get passiveMode(): boolean {
    throw new Error("[AltV:server] AltVPlayer.passiveMode: unsupported operation");
  }

  public setPassiveMode(_enabled: boolean): void {
    throw new Error("[AltV:server] AltVPlayer.setPassiveMode: unsupported operation");
  }

  public equipWeapon(_weapon: string, _ammo: number, _damage?: IWeaponDamageProfile): bigint {
    throw new Error("[AltV:server] AltVPlayer.equipWeapon: unsupported operation");
  }

  public addWeaponAmmo(_weapon: string, _ammo: number, _revision: bigint): void {
    throw new Error("[AltV:server] AltVPlayer.addWeaponAmmo: unsupported operation");
  }

  public getWeaponState(_weapon: string): IWeaponState {
    throw new Error("[AltV:server] AltVPlayer.getWeaponState: unsupported operation");
  }

  public giveWeapon(weapon: string, ammo: number): void {
    return this.mpEntity.giveWeapon(weapon, ammo, true);
  }

  public removeWeapon(weapon: string): void {
    return this.mpEntity.removeWeapon(hash(weapon));
  }

  public removeAllWeapons(): void {
    this.mpEntity.removeAllWeapons(true);
  }

  public setWeaponTint(weapon: string | number, tint: number): boolean {
    if (!this.mpEntity.hasWeapon(weapon)) return false;
    this.mpEntity.setWeaponTintIndex(this._hash(weapon), tint);
    return true;
  }

  public getWeaponAmmo(weapon: string | number): number | null {
    if (!this.mpEntity.hasWeapon(weapon)) return null;
    return this.mpEntity.getWeaponAmmo(weapon);
  }

  /** The alt:V server does not know the clip. */
  public getWeaponClip(_weapon: string | number): number | null {
    return null;
  }

  public setWeaponClip(_weapon: string | number, _clip: number): boolean {
    return false;
  }

  public setCurrentWeapon(weapon: string | number): boolean {
    if (!this.mpEntity.hasWeapon(weapon)) return false;
    this.mpEntity.currentWeapon = this._hash(weapon);
    return true;
  }

  public giveWeaponComponent(weapon: string | number, component: string | number): boolean {
    if (!this.mpEntity.hasWeapon(weapon)) return false;
    this.mpEntity.addWeaponComponent(this._hash(weapon), this._hash(component));
    return true;
  }

  public removeWeaponComponent(weapon: string | number, component: string | number): boolean {
    if (!this.mpEntity.hasWeapon(weapon)) return false;
    this.mpEntity.removeWeaponComponent(this._hash(weapon), this._hash(component));
    return true;
  }

  private _hash(value: string | number): number {
    return typeof value === "number" ? value : hash(value);
  }

  public enableVoiceTo(player: AltVPlayer): void {
    throw new Error(`Not implemented (enableVoiceTo: ${this.id} -> ${player.id})`);
  }

  public disableVoiceTo(player: AltVPlayer): void {
    throw new Error(`Not implemented (disableVoiceTo: ${this.id} -> ${player.id})`);
  }

  public get voiceMuted(): boolean {
    return false;
  }

  public setVoiceMuted(_muted: boolean): void {
    throw new Error(`Not implemented (setVoiceMuted: ${this.id})`);
  }

  public get voiceDeafened(): boolean {
    return false;
  }

  public setVoiceDeafened(_deafened: boolean): void {
    throw new Error(`Not implemented (setVoiceDeafened: ${this.id})`);
  }

  public putIntoVehicle(vehicle: AltVVehicle, seat?: number): void {
    const mpVehicle = Vehicle.getByID(vehicle.id);

    if (!mpVehicle) {
      throw new Error(`Multiplayer vehicle with id ${vehicle.id} not found`);
    }

    return this.mpEntity.setIntoVehicle(mpVehicle, (seat ?? VehicleSeat.DRIVER) + 1);
  }

  public ejectFromVehicle(): void {
    return this.mpEntity.clearTasks();
  }

  public setCustomization(data: Partial<ICustomization>): void {
    throw new Error(`Not implemented (setCustomization: ${data})`);
  }

  public setHeadOverlay(
    overlayID: number,
    index: number,
    opacity: number,
    firstColor: number,
    secondColor: number,
  ): void {
    this.mpEntity.setHeadOverlayColor(overlayID, 1, firstColor, secondColor);
    this.mpEntity.setHeadOverlay(overlayID, index, opacity);
  }

  public setEyeColor(colorID: number): void {
    this.mpEntity.setEyeColor(colorID);
  }

  public setProp(propID: number, drawableID: number, textureID: number): void {
    this.mpEntity.setProp(propID, drawableID, textureID);
  }

  public setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void {
    this.mpEntity.setClothes(componentID, drawableID, textureID, paletteID);
  }

  public setHairColor(colorID: number, highlightColorID: number): void {
    this.mpEntity.setHairColor(colorID);
    this.mpEntity.setHairHighlightColor(highlightColorID);
  }

  public kick(reason?: string): void {
    return this.mpEntity.kick(reason);
  }

  public playAnimation(dictionary: string, name: string, speed: number, flag: number): void {
    const durationDefault = 10000;

    const blendInSpeedDefault = undefined;
    const blendOutSpeedDefault = undefined;
    const duration = durationDefault * speed;
    const flags = flag;
    const playbackRate = 1;
    const lockX = false;
    const lockY = false;
    const lockZ = false;

    return this.mpEntity.playAnimation(
      dictionary,
      name,
      blendInSpeedDefault,
      blendOutSpeedDefault,
      duration,
      flags,
      playbackRate,
      lockX,
      lockY,
      lockZ,
    );
  }

  public stopAnimation(): void {
    this.mpEntity.clearTasks();
  }

  public get movementClipset(): string | null {
    return null;
  }

  public get strafeClipset(): string | null {
    return null;
  }

  public setMovementClipset(_name: string | null, _strafe?: string | null): void {
    throw new Error("Not implemented: AltVPlayer.setMovementClipset");
  }

  public attachTo(_parent: IPlayer, _bone: number, _offset: IVector3D, _rotation: IVector3D): boolean {
    return false;
  }

  public detach(): boolean {
    return false;
  }

  public get attachedTo(): IPlayer | null {
    return null;
  }

  public get alpha(): number {
    throw new Error("Not implemented: AltVPlayer.alpha");
  }

  public setAlpha(_alpha: number): void {
    throw new Error("Not implemented: AltVPlayer.setAlpha");
  }

  public get scenario(): string | null {
    return null;
  }

  public playScenario(_name: string): boolean {
    return false;
  }

  public stopScenario(): void {}

  public removeFromVehicle(): void {
    throw new Error("Not implemented (removeFromVehicle)");
  }
}
