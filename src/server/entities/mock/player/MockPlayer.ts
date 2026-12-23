import {
  type IConnectionSecurity,
  type IWeaponDamageProfile,
  type IWeaponState,
  type IPlayer,
} from "../../common/player/IPlayer";
import { MockEntity, type IMockEntityOptions } from "../entity/MockEntity";
import { type Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { RockMod } from "../../../RockMod";
import { type RageVehicle } from "../../ragemp/vehicle/RageVehicle";
import { type IMockClientRPC } from "../../../net/mock/rpc/MockRPCManager";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { type IServerToClientEvents } from "../../../../shared";
import { type ClientEmitResult } from "../../../net/common/events/types";

export interface IMockPlayerOptions extends IMockEntityOptions, Partial<IConnectionSecurity> {
  name?: string;
  socialClub?: string;
  health?: number;
  heading?: number;
  armour?: number;
  weapon?: number;
  weaponAmmo?: number;
  ip?: string;
  serial?: string;
}

interface IMockPlayerData extends IConnectionSecurity {
  name: string;
  socialClub: string;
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

  public get name(): string {
    return this._playerData.name;
  }

  public get socialClub(): string {
    return this._playerData.socialClub;
  }

  public get isSecure(): boolean {
    return this._playerData.isSecure;
  }

  public get verifiedId(): string | null {
    return this._playerData.verifiedId;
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
    throw new Error("Not implemented: MockPlayer.collisionEnabled");
  }

  public setCollision(_enabled: boolean, _keepPhysics: boolean): void {
    throw new Error("Not implemented: MockPlayer.setCollision");
  }

  public get frozen(): boolean {
    throw new Error("Not implemented: MockPlayer.frozen");
  }

  public freezePosition(_frozen: boolean): void {
    throw new Error("Not implemented: MockPlayer.freezePosition");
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
    throw new Error("Not implemented: MockPlayer.collisionWithPlayers");
  }

  public setCollisionWithPlayers(_enabled: boolean): void {
    throw new Error("Not implemented: MockPlayer.setCollisionWithPlayers");
  }

  public get isDead(): boolean {
    return this.health <= 0;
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
      isSecure = false,
      verifiedId = null,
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
      isSecure,
      verifiedId: isSecure ? verifiedId : null,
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

  public enableVoiceTo(player: MockPlayer): void {
    throw new Error(`${player.name}: Not implemented: enableVoiceTo`);
  }

  public disableVoiceTo(player: MockPlayer): void {
    throw new Error(`${player.name}: Not implemented: disableVoiceTo`);
  }

  public putIntoVehicle(vehicle: RageVehicle, seat?: number): void {
    throw new Error(`${this.name}: ${vehicle.id} ${seat} putIntoVehicle`);
  }

  public ejectFromVehicle(): void {
    throw new Error("Not implemented: ejectFromVehicle");
  }

  public getAppearance(): never {
    throw new Error("Not implemented: MockPlayer.getAppearance");
  }

  public setAppearance(): never {
    throw new Error("Not implemented: MockPlayer.setAppearance");
  }

  public resetAppearance(): never {
    throw new Error("Not implemented: MockPlayer.resetAppearance");
  }

  public setHeadBlendData(): never {
    throw new Error("Not implemented: MockPlayer.setHeadBlendData");
  }

  public setFaceFeature(): never {
    throw new Error("Not implemented: MockPlayer.setFaceFeature");
  }

  public setHeadOverlayColor(): never {
    throw new Error("Not implemented: MockPlayer.setHeadOverlayColor");
  }

  public clearProp(): never {
    throw new Error("Not implemented: MockPlayer.clearProp");
  }

  public setDecoration(): never {
    throw new Error("Not implemented: MockPlayer.setDecoration");
  }

  public removeDecoration(): never {
    throw new Error("Not implemented: MockPlayer.removeDecoration");
  }

  public clearDecorations(): never {
    throw new Error("Not implemented: MockPlayer.clearDecorations");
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

  public removeFromVehicle(): void {
    throw new Error("Not implemented removeFromVehicle");
  }
}
