import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type IPlayer,
  type IPlayerSnapshot,
  readPlayerSnapshot,
} from "../../common/player/IPlayer";
import { MockEntity, type IMockEntityOptions } from "../entity/MockEntity";
import { type IVector3D, type Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { RockMod } from "../../../RockMod";
import { type RageVehicle } from "../../ragemp/vehicle/RageVehicle";
import { type IMockClientRPC } from "../../../net/mock/rpc/MockRPCManager";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type IServerToClientEvents } from "../../../../shared";
import { type ClientEmitResult } from "../../../net/common/events/types";

export interface IMockPlayerOptions extends IMockEntityOptions {
  name?: string;
  socialClub?: string;
  rgscId?: string;
  health?: number;
  heading?: number;
  armour?: number;
  weapon?: number;
  weaponAmmo?: number;
  ip?: string;
  serial?: string;
}

interface IMockPlayerData {
  name: string;
  socialClub: string;
  rgscId: string;
  heading: number;
  health: number;
  armour: number;
  weapon: number;
  weaponAmmo: number;
  ip: string;
  serial: string;
}

export class MockPlayer extends MockEntity implements IPlayer {
  private readonly _playerData: IMockPlayerData;

  private readonly _control = { frozen: false, collision: true, collisionWithPlayers: true };

  public get name(): string {
    return this._playerData.name;
  }

  public get socialClub(): string {
    return this._playerData.socialClub;
  }

  public get rgscId(): string {
    return this._playerData.rgscId;
  }

  public get heading(): number {
    return this._playerData.heading;
  }

  public get health(): number {
    return this._playerData.health;
  }

  public get armour(): number {
    return this._playerData.armour;
  }

  public get autoRespawn(): boolean {
    throw new Error("Not implemented: MockPlayer.autoRespawn");
  }

  public get clientTransformEnabled(): boolean {
    throw new Error("Not implemented: MockPlayer.clientTransformEnabled");
  }

  public setClientTransformEnabled(_enabled: boolean): void {
    throw new Error("Not implemented: MockPlayer.setClientTransformEnabled");
  }

  public get collisionEnabled(): boolean {
    return this._control.collision;
  }

  public setCollision(enabled: boolean, _keepPhysics: boolean): void {
    this._control.collision = enabled;
  }

  public get frozen(): boolean {
    return this._control.frozen;
  }

  public freezePosition(frozen: boolean): void {
    this._control.frozen = frozen;
  }

  public get invincible(): boolean {
    throw new Error("Not implemented: MockPlayer.invincible");
  }

  public setInvincible(_enabled: boolean): void {
    throw new Error("Not implemented: MockPlayer.setInvincible");
  }

  public get healthRecharge(): number | null {
    return null;
  }

  public setHealthRecharge(_multiplier: number): boolean {
    return false;
  }

  public get collisionWithPlayers(): boolean {
    return this._control.collisionWithPlayers;
  }

  public setCollisionWithPlayers(enabled: boolean): void {
    this._control.collisionWithPlayers = enabled;
  }

  public get isDead(): boolean {
    return this.health <= 0;
  }

  public snapshot(): IPlayerSnapshot {
    return readPlayerSnapshot(this);
  }

  public get ip(): string {
    return this._playerData.ip;
  }

  public get serial(): string {
    return this._playerData.serial;
  }

  public get vehicle(): null {
    return null;
  }

  public get seat(): number {
    return -1;
  }

  public get weapon(): number {
    return this._playerData.weapon;
  }

  public get weaponAmmo(): number {
    return this._playerData.weaponAmmo;
  }

  public get eyeColor(): number {
    return 0;
  }

  public get streamedPlayers(): MockPlayer[] {
    return [];
  }

  public constructor(options: IMockPlayerOptions) {
    super(options);

    const {
      name = "Mock Player",
      socialClub = "mock_club",
      rgscId = "",
      health = 100,
      heading = 0,
      armour = 0,
      weapon = 0,
      weaponAmmo = 0,
      ip = "127.0.0.1",
      serial = "mock_serial",
    } = options;

    this._playerData = {
      name,
      socialClub,
      rgscId,
      health,
      heading,
      armour,
      weapon,
      weaponAmmo,
      ip,
      serial,
    };
  }

  public emitEvent<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult | void {
    return RockMod.instance.net.events.emitClient(this, eventName, ...args);
  }

  public emitRPC<K extends keyof IMockClientRPC>(
    rpcName: K,
    ...args: Parameters<IMockClientRPC[K]>
  ): Promise<ReturnType<IMockClientRPC[K]>> {
    return RockMod.instance.net.rpc.emitClient(this, rpcName, ...args);
  }

  public spawn(position: Vector3D): void {
    this.setPosition(position);
    this._playerData.health = 100;
  }

  public setName(name: string): void {
    this._playerData.name = name;
  }

  public setHeading(value: number): void {
    this._playerData.heading = value;
  }

  public setAutoRespawn(_enabled: boolean): void {
    throw new Error("Not implemented: MockPlayer.setAutoRespawn");
  }

  public setHealth(value: number): void {
    this._playerData.health = MathClamp(value, 0, 100);
  }

  public setArmour(value: number): void {
    this._playerData.armour = MathClamp(value, 0, 100);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    this._playerData.weapon = RockMod.instance.utils.hash(weapon);
    this._playerData.weaponAmmo = ammo;
  }

  public get passiveMode(): boolean {
    throw new Error("[Mock:server] MockPlayer.passiveMode: unsupported operation");
  }

  public setPassiveMode(_enabled: boolean): void {
    throw new Error("[Mock:server] MockPlayer.setPassiveMode: unsupported operation");
  }

  public equipWeapon(_weapon: string, _ammo: number, _damage?: IWeaponDamageProfile): bigint {
    throw new Error("[Mock:server] MockPlayer.equipWeapon: unsupported operation");
  }

  public addWeaponAmmo(_weapon: string, _ammo: number, _revision: bigint): void {
    throw new Error("[Mock:server] MockPlayer.addWeaponAmmo: unsupported operation");
  }

  public getWeaponState(_weapon: string): IWeaponState {
    throw new Error("[Mock:server] MockPlayer.getWeaponState: unsupported operation");
  }

  public giveWeapon(weapon: string, ammo: number): void {
    this.setWeaponAmmo(weapon, ammo);
  }

  /** The mock tracks one weapon: the last one given. */
  public getWeaponAmmo(weapon: string | number): number | null {
    return this._ownsWeapon(weapon) ? this._playerData.weaponAmmo : null;
  }

  public getWeaponClip(_weapon: string | number): number | null {
    return null;
  }

  public setWeaponClip(_weapon: string | number, _clip: number): boolean {
    return false;
  }

  public setCurrentWeapon(weapon: string | number): boolean {
    return this._ownsWeapon(weapon);
  }

  public giveWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  public removeWeaponComponent(_weapon: string | number, _component: string | number): boolean {
    return false;
  }

  private _ownsWeapon(weapon: string | number): boolean {
    const hash = typeof weapon === "number" ? weapon : RockMod.instance.utils.hash(weapon);
    return this._playerData.weapon !== 0 && this._playerData.weapon === hash;
  }

  public removeWeapon(weapon: string): void {
    if (this._playerData.weapon === RockMod.instance.utils.hash(weapon)) {
      this._playerData.weapon = 0;
      this._playerData.weaponAmmo = 0;
    }
  }

  public removeAllWeapons(): void {
    this._playerData.weapon = 0;
    this._playerData.weaponAmmo = 0;
  }

  public setWeaponTint(_weapon: string | number, _tint: number): boolean {
    return false;
  }

  public enableVoiceTo(player: MockPlayer): void {
    throw new Error(`${player.name}: Not implemented: enableVoiceTo`);
  }

  public disableVoiceTo(player: MockPlayer): void {
    throw new Error(`${player.name}: Not implemented: disableVoiceTo`);
  }

  private _voiceMuted = false;

  public get voiceMuted(): boolean {
    return this._voiceMuted;
  }

  public setVoiceMuted(muted: boolean): void {
    this._voiceMuted = muted;
  }

  private _voiceDeafened = false;

  public get voiceDeafened(): boolean {
    return this._voiceDeafened;
  }

  public setVoiceDeafened(deafened: boolean): void {
    this._voiceDeafened = deafened;
  }

  public putIntoVehicle(vehicle: RageVehicle, seat?: number): void {
    throw new Error(`${this.name}: ${vehicle.id} ${seat} putIntoVehicle`);
  }

  public ejectFromVehicle(): void {
    throw new Error("Not implemented: ejectFromVehicle");
  }

  public setCustomization(): void {
    throw new Error("Not implemented: setCustomization");
  }

  public setHeadOverlay(): void {
    throw new Error("Not implemented: setHeadOverlay");
  }

  public setEyeColor(): void {
    throw new Error("Not implemented: setEyeColor");
  }

  public setProp(): void {
    throw new Error("Not implemented: setProp");
  }

  public setClothes(): void {
    throw new Error("Not implemented: setClothes");
  }

  public setHairColor(): void {
    throw new Error("Not implemented: setHairColor");
  }

  public kick(): void {
    throw new Error("Not implemented: kick");
  }

  public playAnimation(): void {
    throw new Error("Not implemented: playAnimation");
  }

  public stopAnimation(): void {
    throw new Error("Not implemented: stopAnimation");
  }

  private _clipsets: { move: string | null; strafe: string | null } = { move: null, strafe: null };

  private _attachedTo: IPlayer | null = null;

  public get movementClipset(): string | null {
    return this._clipsets.move;
  }

  public get strafeClipset(): string | null {
    return this._clipsets.strafe;
  }

  public setMovementClipset(name: string | null, strafe?: string | null): void {
    this._clipsets = { move: name, strafe: strafe === undefined ? this._clipsets.strafe : strafe };
  }

  public attachTo(parent: IPlayer, _bone: number, _offset: IVector3D, _rotation: IVector3D): boolean {
    if (parent.id === this.id) return false;
    this._attachedTo = parent;
    return true;
  }

  public detach(): boolean {
    if (!this._attachedTo) return false;
    this._attachedTo = null;
    return true;
  }

  public get attachedTo(): IPlayer | null {
    return this._attachedTo;
  }

  public get alpha(): number {
    throw new Error("Not implemented: MockPlayer.alpha");
  }

  public setAlpha(_alpha: number): void {
    throw new Error("Not implemented: MockPlayer.setAlpha");
  }

  public get scenario(): string | null {
    return null;
  }

  public playScenario(_name: string): boolean {
    return false;
  }

  public stopScenario(): void {}

  public removeFromVehicle(): void {
    throw new Error("Not implemented removeFromVehicle");
  }
}
