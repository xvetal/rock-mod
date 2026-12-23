import {
  type IWeaponDamageProfile,
  type IWeaponState,
  type ICustomization,
  type IPlayer,
} from "../../common/player/IPlayer";
import { VIMPEntity } from "../entity/VIMPEntity";
import { type VIMPVehicle } from "../vehicle/VIMPVehicle";
import { fromVimpSeat, toVimpSeat } from "../vehicle/VIMPSeat";
import { BaseObjectType, type IServerToClientEvents } from "../../../../shared";
import { type ClientEmitResult } from "../../../net/common/events/types";
import { type IClientRPCList } from "../../../../shared/net/common/rpc/types";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { MathClamp } from "../../../../shared/common/utils/math/Math";
import { RockMod } from "../../../RockMod";
import type { Player as VimpPlayer } from "@vimp-mp/types/server";

const notImplemented = (name: string): never => {
  throw new Error(`Not implemented yet: ${name}`);
};

const toHash = (value: string | number): number =>
  typeof value === "number" ? value : RockMod.instance.utils.hash(value);

export interface IVIMPPlayerOptions {
  vimpPlayer: VimpPlayer;
}

export class VIMPPlayer extends VIMPEntity implements IPlayer {
  private readonly _vimpPlayer: VimpPlayer;

  public override get id(): number {
    return this._vimpPlayer.id;
  }

  public override get type(): BaseObjectType {
    return BaseObjectType.Player;
  }

  public override get isExists(): boolean {
    // Ids are reused: only this wrapper's own session counts, not a newer player with the same id.
    return vimp.players.getById(this._vimpPlayer.id) === this._vimpPlayer;
  }

  public override get position(): IVector3D {
    const p = this._vimpPlayer.position;
    if (!p) return new Vector3D(0, 0, 0);
    return new Vector3D(p.x, p.y, p.z);
  }

  public override get dimension(): number {
    return this._vimpPlayer.dimension;
  }

  public override get model(): number {
    return this._vimpPlayer.model;
  }

  // VIMP exposes only heading; pitch/roll (x/y components) are silently dropped on setRotation.
  public override get rotation(): IVector3D {
    return new Vector3D(0, 0, this._vimpPlayer.heading);
  }

  public get name(): string {
    return this._vimpPlayer.name;
  }

  public get socialClub(): string {
    return this._vimpPlayer.socialClub;
  }

  public get isSecure(): boolean {
    return false;
  }

  public get verifiedId(): string | null {
    return null;
  }

  public get heading(): number {
    return this._vimpPlayer.heading;
  }

  public get health(): number {
    return this._vimpPlayer.health;
  }

  public get armour(): number {
    return this._vimpPlayer.armour;
  }

  public get autoRespawn(): boolean {
    const { autoRespawn } = this._vimpPlayer;
    if (typeof autoRespawn === "boolean") return autoRespawn;

    return notImplemented("VIMPPlayer.autoRespawn");
  }

  public get clientTransformEnabled(): boolean {
    throw new Error("Not implemented: VIMPPlayer.clientTransformEnabled");
  }

  public setClientTransformEnabled(_enabled: boolean): void {
    throw new Error("Not implemented: VIMPPlayer.setClientTransformEnabled");
  }

  public get collisionEnabled(): boolean {
    throw new Error("Not implemented: VIMPPlayer.collisionEnabled");
  }

  public setCollision(_enabled: boolean, _keepPhysics: boolean): void {
    throw new Error("Not implemented: VIMPPlayer.setCollision");
  }

  public get frozen(): boolean {
    throw new Error("Not implemented: VIMPPlayer.frozen");
  }

  public freezePosition(_frozen: boolean): void {
    throw new Error("Not implemented: VIMPPlayer.freezePosition");
  }

  public get invincible(): boolean {
    return this._vimpPlayer.invincible === true;
  }

  /** No-op without the combat API (`capabilities.combat.invincible`). */
  public setInvincible(enabled: boolean): void {
    const combat = this._vimpPlayer;
    if ("invincible" in combat) combat.invincible = enabled;
  }

  public get healthRecharge(): number | null {
    const { healthRecharge } = this._vimpPlayer;
    return typeof healthRecharge === "number" ? healthRecharge : null;
  }

  public setHealthRecharge(multiplier: number): boolean {
    const combat = this._vimpPlayer;
    if (!("healthRecharge" in combat) || !Number.isFinite(multiplier) || multiplier < 0) return false;
    combat.healthRecharge = multiplier;
    return true;
  }

  public get collisionWithPlayers(): boolean {
    throw new Error("Not implemented: VIMPPlayer.collisionWithPlayers");
  }

  public setCollisionWithPlayers(_enabled: boolean): void {
    throw new Error("Not implemented: VIMPPlayer.setCollisionWithPlayers");
  }

  public get isDead(): boolean {
    return this._vimpPlayer.health <= 0;
  }

  public get ip(): string {
    const player = this._vimpPlayer;
    const ip = "ip" in player ? player.ip : undefined;
    return typeof ip === "string" ? ip : "";
  }

  public get serial(): string {
    return this._vimpPlayer.identity?.hwid ?? "";
  }

  public get vehicle(): VIMPVehicle | null {
    const vimpVehicle = this._vimpPlayer.vehicle;
    if (!vimpVehicle) return null;
    return RockMod.instance.vehicles.findByID(vimpVehicle.id) as VIMPVehicle | null;
  }

  public get seat(): number {
    return fromVimpSeat(this._vimpPlayer.seat);
  }

  public get weapon(): number {
    return this._vimpPlayer.currentWeapon;
  }

  public get weaponAmmo(): number {
    return this._vimpPlayer.ammo;
  }

  protected override get vimpMeta(): VimpPlayer {
    return this._vimpPlayer;
  }

  public get eyeColor(): number {
    return notImplemented("VIMPPlayer.eyeColor");
  }

  public get streamedPlayers(): VIMPPlayer[] {
    return notImplemented("VIMPPlayer.streamedPlayers");
  }

  public constructor(options: IVIMPPlayerOptions) {
    super();
    this._vimpPlayer = options.vimpPlayer;
  }

  public override destroy(): void {
    notImplemented("VIMPPlayer.destroy");
  }

  public override setPosition(value: IVector3D): void {
    this._vimpPlayer.teleport(value.x, value.y, value.z);
  }

  public override setDimension(value: number): void {
    this._vimpPlayer.dimension = value;
  }

  public override setModel(value: string): void {
    // VIMP runtime accepts a string and JOAATs server-side via op_set_player_model.
    this._vimpPlayer.model = value as unknown as number;
  }

  public override setRotation(value: IVector3D): void {
    this._vimpPlayer.heading = value.z;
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

  public spawn(position: IVector3D): void {
    if (!this._vimpPlayer.spawn(position)) {
      throw new Error("[VIMP:server] VIMPPlayer.spawn failed");
    }
  }

  public setName(name: string): void {
    this._vimpPlayer.name = name;
  }

  public setHeading(value: number): void {
    this._vimpPlayer.heading = value;
  }

  public setAutoRespawn(enabled: boolean): void {
    if (!("autoRespawn" in this._vimpPlayer)) notImplemented("VIMPPlayer.setAutoRespawn");
    this._vimpPlayer.autoRespawn = enabled;
  }

  public setHealth(value: number): void {
    // VIMP truncates fractions, so a living player below 1 HP would be killed outright.
    const health = MathClamp(value, 0, 100);
    this._vimpPlayer.health = health > 0 && health < 1 && !this.isDead ? 1 : health;
  }

  public setArmour(value: number): void {
    this._vimpPlayer.armour = MathClamp(value, 0, 100);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    this._vimpPlayer.setWeaponAmmo(RockMod.instance.utils.hash(weapon), ammo);
  }

  public get passiveMode(): boolean {
    throw new Error("[VIMP:server] VIMPPlayer.passiveMode: unsupported operation");
  }

  public setPassiveMode(_enabled: boolean): void {
    throw new Error("[VIMP:server] VIMPPlayer.setPassiveMode: unsupported operation");
  }

  public equipWeapon(_weapon: string, _ammo: number, _damage?: IWeaponDamageProfile): bigint {
    throw new Error("[VIMP:server] VIMPPlayer.equipWeapon: unsupported operation");
  }

  public addWeaponAmmo(_weapon: string, _ammo: number, _revision: bigint): void {
    throw new Error("[VIMP:server] VIMPPlayer.addWeaponAmmo: unsupported operation");
  }

  public getWeaponState(_weapon: string): IWeaponState {
    throw new Error("[VIMP:server] VIMPPlayer.getWeaponState: unsupported operation");
  }

  public giveWeapon(weapon: string, ammo: number): void {
    this._vimpPlayer.giveWeapon(RockMod.instance.utils.hash(weapon), ammo);
  }

  public removeWeapon(weapon: string): void {
    this._vimpPlayer.removeWeapon(RockMod.instance.utils.hash(weapon));
  }

  /** May lag a shot by one sync frame; VIMP reports shots through `rm::playerWeaponShotCheck`. */
  public getWeaponAmmo(weapon: string | number): number | null {
    const { getWeaponAmmo } = this._vimpPlayer;
    if (typeof getWeaponAmmo !== "function") return null;
    return getWeaponAmmo.call(this._vimpPlayer, toHash(weapon));
  }

  public getWeaponClip(weapon: string | number): number | null {
    const { getWeaponClip } = this._vimpPlayer;
    if (typeof getWeaponClip !== "function") return null;
    return getWeaponClip.call(this._vimpPlayer, toHash(weapon));
  }

  /** A weapon not in hand may take its clip only when it is next held. */
  public setWeaponClip(weapon: string | number, clip: number): boolean {
    const { setWeaponClip } = this._vimpPlayer;
    if (typeof setWeaponClip !== "function") return false;
    return setWeaponClip.call(this._vimpPlayer, toHash(weapon), clip);
  }

  public setCurrentWeapon(weapon: string | number): boolean {
    const { setCurrentWeapon } = this._vimpPlayer;
    if (typeof setCurrentWeapon !== "function") return false;
    return setCurrentWeapon.call(this._vimpPlayer, toHash(weapon));
  }

  /** Only the owner sees a component given from the VIMP server. */
  public giveWeaponComponent(weapon: string | number, component: string | number): boolean {
    const { giveWeaponComponent } = this._vimpPlayer;
    if (typeof giveWeaponComponent !== "function") return false;
    return giveWeaponComponent.call(this._vimpPlayer, toHash(weapon), toHash(component));
  }

  public removeWeaponComponent(weapon: string | number, component: string | number): boolean {
    const { removeWeaponComponent } = this._vimpPlayer;
    if (typeof removeWeaponComponent !== "function") return false;
    return removeWeaponComponent.call(this._vimpPlayer, toHash(weapon), toHash(component));
  }

  public enableVoiceTo(_player: VIMPPlayer): void {
    // VIMP routes proximity voice to the speaker's streaming observers
    // automatically. There is no per-listener allow-list to update here.
  }

  public disableVoiceTo(_player: VIMPPlayer): void {
    // VIMP removes observers from proximity voice routing automatically when
    // they leave the speaker's streaming range.
  }

  public putIntoVehicle(vehicle: VIMPVehicle, seat = 0): void {
    this._vimpPlayer.putIntoVehicle(vehicle.id, toVimpSeat(seat));
  }

  public ejectFromVehicle(): void {
    this._vimpPlayer.removeFromVehicle();
  }

  public getAppearance(): never {
    return notImplemented("VIMPPlayer.getAppearance");
  }

  public setAppearance(): never {
    return notImplemented("VIMPPlayer.setAppearance");
  }

  public resetAppearance(): never {
    return notImplemented("VIMPPlayer.resetAppearance");
  }

  public setHeadBlendData(): never {
    return notImplemented("VIMPPlayer.setHeadBlendData");
  }

  public setFaceFeature(): never {
    return notImplemented("VIMPPlayer.setFaceFeature");
  }

  public setHeadOverlayColor(): never {
    return notImplemented("VIMPPlayer.setHeadOverlayColor");
  }

  public clearProp(): never {
    return notImplemented("VIMPPlayer.clearProp");
  }

  public setDecoration(): never {
    return notImplemented("VIMPPlayer.setDecoration");
  }

  public removeDecoration(): never {
    return notImplemented("VIMPPlayer.removeDecoration");
  }

  public clearDecorations(): never {
    return notImplemented("VIMPPlayer.clearDecorations");
  }

  public setCustomization(_data: ICustomization): void {
    notImplemented("VIMPPlayer.setCustomization");
  }

  public setHeadOverlay(
    _overlayID: number,
    _index: number,
    _opacity: number,
    _firstColor: number,
    _secondColor: number,
  ): void {
    notImplemented("VIMPPlayer.setHeadOverlay");
  }

  public setEyeColor(_colorID: number): void {
    notImplemented("VIMPPlayer.setEyeColor");
  }

  public setProp(_propID: number, _drawableID: number, _textureID: number): void {
    notImplemented("VIMPPlayer.setProp");
  }

  public setClothes(_componentID: number, _drawableID: number, _textureID: number, _paletteID: number): void {
    notImplemented("VIMPPlayer.setClothes");
  }

  public setHairColor(_colorID: number, _highlightColorID: number): void {
    notImplemented("VIMPPlayer.setHairColor");
  }

  public kick(reason?: string): void {
    this._vimpPlayer.kick(reason ?? "");
  }

  public playAnimation(dictionary: string, name: string, speed: number, flag: number): void {
    this._vimpPlayer.playAnimation(dictionary, name, speed, flag);
  }

  public stopAnimation(): void {
    this._vimpPlayer.stopAnimation();
  }

  public removeFromVehicle(): void {
    this._vimpPlayer.removeFromVehicle();
  }
}
