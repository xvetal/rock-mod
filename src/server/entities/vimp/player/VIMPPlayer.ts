import {
  type ICustomization,
  type IPlayer,
  type IPlayerAppearanceChange,
  type IPlayerAttachOptions,
  type IPlayerSnapshot,
  readPlayerSnapshot,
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
import { isClipsetName, toEntityAlpha } from "../../../../shared/internal/entityPresentationMeta";
import { vimpFeature } from "../vimpFeature";
import type { Player as VimpPlayer, PlayerAppearanceChange } from "@vimp-mp/types/server";

let noScenariosWarned = false;

const notImplemented = (name: string): never => {
  throw new Error(`Not implemented yet: ${name}`);
};

const WEAPON_UNARMED = 0xa2719263;

const FREEMODE_MALE = "mp_m_freemode_01";
const FREEMODE_FEMALE = "mp_f_freemode_01";

let appearanceWarned = false;

// Older runtimes keep no server appearance: setters become no-ops there instead of throwing.
const hasAppearance = (): boolean => {
  if (vimp.supportsPlayerAppearance === true) return true;
  if (!appearanceWarned) {
    appearanceWarned = true;
    console.warn(
      "[rock-mod] VIMP: no vimp.supportsPlayerAppearance on this server; player appearance setters do nothing",
    );
  }
  return false;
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

  public get rgscId(): string {
    return this._vimpPlayer.rgscId;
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

  public get collisionEnabled(): boolean {
    return vimp.supportsEntityPhysics === true ? this._vimpPlayer.collision : true;
  }

  public setCollision(enabled: boolean, keepPhysics: boolean): void {
    if (vimpFeature("supportsEntityPhysics", "VIMPPlayer.setCollision")) {
      this._vimpPlayer.setCollision(enabled, keepPhysics === true);
    }
  }

  public get frozen(): boolean {
    return vimp.supportsEntityPhysics === true ? this._vimpPlayer.frozen : false;
  }

  public freezePosition(frozen: boolean): void {
    if (vimpFeature("supportsEntityPhysics", "VIMPPlayer.freezePosition")) this._vimpPlayer.frozen = frozen;
  }

  public get invincible(): boolean {
    return this._vimpPlayer.invincible === true;
  }

  /** Throws without the server combat API (`capabilities.players.invincible` is `false`). */
  public setInvincible(enabled: boolean): void {
    const combat = this._vimpPlayer;
    if (!("invincible" in combat)) {
      throw new Error("VIMPPlayer.setInvincible: the server has no combat API to block damage");
    }
    combat.invincible = enabled;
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
    return vimp.supportsEntityPhysics === true ? this._vimpPlayer.collisionWithPlayers : true;
  }

  public setCollisionWithPlayers(enabled: boolean): void {
    if (vimpFeature("supportsEntityPhysics", "VIMPPlayer.setCollisionWithPlayers")) {
      this._vimpPlayer.collisionWithPlayers = enabled;
    }
  }

  public get movementClipset(): string | null {
    return vimp.supportsPlayerClipsets === true ? this._vimpPlayer.movementClipset : null;
  }

  public get strafeClipset(): string | null {
    return vimp.supportsPlayerClipsets === true ? this._vimpPlayer.strafeClipset : null;
  }

  public setMovementClipset(name: string | null, strafe?: string | null): void {
    if (!vimpFeature("supportsPlayerClipsets", "VIMPPlayer.setMovementClipset")) return;
    if ((name !== null && !isClipsetName(name)) || (strafe && !isClipsetName(strafe))) {
      console.warn(`[rock-mod] Clip set "${String(name)}"/"${String(strafe)}" refused for player ${this.id}: bad name`);
      return;
    }
    this._vimpPlayer.movementClipset = name;
    if (strafe !== undefined) this._vimpPlayer.strafeClipset = strafe;
  }

  public attachTo(
    parent: IPlayer,
    bone: number,
    offset: IVector3D,
    rotation: IVector3D,
    options?: IPlayerAttachOptions,
  ): boolean {
    if (!vimpFeature("supportsPlayerAttach", "VIMPPlayer.attachTo")) return false;
    const target = vimp.players.getById(parent.id);
    if (!target) return false;
    return this._vimpPlayer.attachTo(
      target,
      bone,
      { x: offset.x, y: offset.y, z: offset.z },
      { x: rotation.x, y: rotation.y, z: rotation.z },
      { collision: options?.collision === true, fixedRotation: options?.fixedRotation !== false },
    );
  }

  public detach(): boolean {
    if (vimp.supportsPlayerAttach !== true) return false;
    return this._vimpPlayer.detach();
  }

  public get attachedTo(): IPlayer | null {
    if (vimp.supportsPlayerAttach !== true) return null;
    const parent = this._vimpPlayer.attachedTo;
    if (!parent || vimp.players.getById(parent.id) !== parent) return null;
    return RockMod.instance.players.findByID(parent.id);
  }

  public get isDead(): boolean {
    return this._vimpPlayer.health <= 0;
  }

  public snapshot(): IPlayerSnapshot {
    return readPlayerSnapshot(this);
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

  /** `WEAPON_UNARMED` when nothing is in hand, as on RAGE (VIMP reports 0). */
  public get weapon(): number {
    return this._vimpPlayer.currentWeapon || WEAPON_UNARMED;
  }

  public get weaponAmmo(): number {
    return this._vimpPlayer.ammo;
  }

  protected override get vimpMeta(): VimpPlayer {
    return this._vimpPlayer;
  }

  /** -1 when not set or on runtimes without server appearance. */
  public get eyeColor(): number {
    const { eyeColor } = this._vimpPlayer;
    return typeof eyeColor === "number" ? eyeColor : -1;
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

  public override setModel(value: string, appearance?: IPlayerAppearanceChange): void {
    if (appearance === undefined || !hasAppearance()) {
      this._vimpPlayer.model = value;
      return;
    }
    this._warnRefused("setModel", this._vimpPlayer.setModel(value, appearance));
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
    // Without auto-respawn VIMP ignores health written to the dead; only spawn revives them.
    if (health > 0 && this._vimpPlayer.health <= 0) {
      console.warn(`[rock-mod] VIMPPlayer.setHealth(${value}) ignored for dead player ${this.id}; use spawn to revive`);
    }
  }

  public setArmour(value: number): void {
    this._vimpPlayer.armour = MathClamp(value, 0, 100);
  }

  public setWeaponAmmo(weapon: string, ammo: number): void {
    this._vimpPlayer.setWeaponAmmo(RockMod.instance.utils.hash(weapon), ammo);
  }

  /** A new weapon would join the reserve its ammunition type kept, and a held one would keep its clip: set both. */
  public giveWeapon(weapon: string, ammo: number): void {
    const hash = RockMod.instance.utils.hash(weapon);
    this._vimpPlayer.giveWeapon(hash, ammo);
    this._vimpPlayer.setWeaponAmmo(hash, ammo);
    this._vimpPlayer.setWeaponClip?.(hash, ammo);
  }

  public removeWeapon(weapon: string): void {
    this._vimpPlayer.removeWeapon(RockMod.instance.utils.hash(weapon));
  }

  public removeAllWeapons(): void {
    if (!this._vimpPlayer.removeAllWeapons()) {
      throw new Error(`[VIMP:server] VIMPPlayer.removeAllWeapons failed for player ${this.id}`);
    }
  }

  public setWeaponTint(weapon: string | number, tint: number): boolean {
    const { setWeaponTint } = this._vimpPlayer;
    if (typeof setWeaponTint !== "function") return false;
    return setWeaponTint.call(this._vimpPlayer, toHash(weapon), tint);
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

  /** Players streaming the owner see it where `vimp.supportsPlayerAppearance`; older servers show it to the owner only. */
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

  /** The listener hears this player at any distance and dimension until disabled or either leaves. */
  public enableVoiceTo(player: VIMPPlayer): void {
    const { enableVoiceTo } = this._vimpPlayer;
    if (typeof enableVoiceTo !== "function") {
      throw new Error("[rock-mod] VIMP: this server has no player.enableVoiceTo");
    }
    if (!enableVoiceTo.call(this._vimpPlayer, player.id)) {
      console.warn(`[rock-mod] VIMP: enableVoiceTo ${this.id} -> ${player.id} refused (offline or listener list full)`);
    }
  }

  public disableVoiceTo(player: VIMPPlayer): void {
    const { disableVoiceTo } = this._vimpPlayer;
    if (typeof disableVoiceTo !== "function") {
      throw new Error("[rock-mod] VIMP: this server has no player.disableVoiceTo");
    }
    disableVoiceTo.call(this._vimpPlayer, player.id);
  }

  public get voiceMuted(): boolean {
    return this._vimpPlayer.voiceMuted === true;
  }

  public setVoiceMuted(muted: boolean): void {
    this._vimpPlayer.voiceMuted = muted;
  }

  public get voiceDeafened(): boolean {
    return this._vimpPlayer.voiceDeafened === true;
  }

  public setVoiceDeafened(deafened: boolean): void {
    this._vimpPlayer.voiceDeafened = deafened;
  }

  public putIntoVehicle(vehicle: VIMPVehicle, seat = 0): void {
    this._vimpPlayer.putIntoVehicle(vehicle.id, toVimpSeat(seat));
  }

  public ejectFromVehicle(): void {
    this._vimpPlayer.removeFromVehicle();
  }

  public setAppearance(change: IPlayerAppearanceChange): boolean {
    if (!hasAppearance()) return false;
    const applied = this._vimpPlayer.setAppearance(change);
    this._warnRefused("setAppearance", applied);
    return applied;
  }

  public setDecoration(collection: number | string, overlay: number | string): boolean {
    if (!hasAppearance()) return false;
    const applied = this._vimpPlayer.setDecoration(collection, overlay);
    this._warnRefused("setDecoration", applied);
    return applied;
  }

  public removeDecoration(collection: number | string, overlay: number | string): boolean {
    if (!hasAppearance()) return false;
    const applied = this._vimpPlayer.removeDecoration(collection, overlay);
    this._warnRefused("removeDecoration", applied);
    return applied;
  }

  public clearDecorations(): boolean {
    if (!hasAppearance()) return false;
    const applied = this._vimpPlayer.clearDecorations();
    this._warnRefused("clearDecorations", applied);
    return applied;
  }

  /** As on RAGE: switches to the freemode model of `gender` (true = male) unless already on it. */
  public setCustomization(data: ICustomization): void {
    if (!hasAppearance()) return;
    const faceFeatures: Record<number, number> = {};
    data.faceFeatures.forEach((scale, index) => {
      faceFeatures[index] = scale;
    });
    const change: PlayerAppearanceChange = {
      headBlend: {
        shapeFirst: data.shapeFirst,
        shapeSecond: data.shapeSecond,
        shapeThird: data.shapeThird,
        skinFirst: data.skinFirst,
        skinSecond: data.skinSecond,
        skinThird: data.skinThird,
        shapeMix: data.shapeMix,
        skinMix: data.skinMix,
        thirdMix: data.thirdMix,
      },
      faceFeatures,
      eyeColor: data.eyeColor,
      hairColor: { color: data.hairColor, highlight: data.highlightColor },
    };
    const model = RockMod.instance.utils.hash(data.gender ? FREEMODE_MALE : FREEMODE_FEMALE) >>> 0;
    const applied =
      this._vimpPlayer.model >>> 0 === model
        ? this._vimpPlayer.setAppearance(change)
        : this._vimpPlayer.setModel(model, change);
    this._warnRefused("setCustomization", applied);
  }

  public setHeadOverlay(
    overlayID: number,
    index: number,
    opacity: number,
    firstColor: number,
    secondColor: number,
  ): void {
    if (!hasAppearance()) return;
    this._warnRefused(
      "setHeadOverlay",
      this._vimpPlayer.setHeadOverlay(overlayID, index, opacity, firstColor, secondColor),
    );
  }

  public setEyeColor(colorID: number): void {
    if (!hasAppearance()) return;
    this._vimpPlayer.eyeColor = colorID;
  }

  /** `drawableID` -1 takes the prop off. */
  public setProp(propID: number, drawableID: number, textureID: number): void {
    if (!hasAppearance()) return;
    this._warnRefused("setProp", this._vimpPlayer.setProp(propID, drawableID, textureID));
  }

  public setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void {
    if (!hasAppearance()) return;
    this._warnRefused("setClothes", this._vimpPlayer.setClothes(componentID, drawableID, textureID, paletteID));
  }

  public setHairColor(colorID: number, highlightColorID: number): void {
    if (!hasAppearance()) return;
    this._warnRefused("setHairColor", this._vimpPlayer.setHairColor(colorID, highlightColorID));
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

  public get scenario(): string | null {
    if (vimp.supportsPlayerScenarios !== true) return null;
    return this._vimpPlayer.scenario ?? null;
  }

  /** VIMP logs the reason of a refusal itself; an unknown name ends at once with `rm::playerAnimationEnd`. */
  public playScenario(name: string): boolean {
    if (vimp.supportsPlayerScenarios !== true) {
      if (!noScenariosWarned) {
        noScenariosWarned = true;
        console.warn(
          `[rock-mod] Scenario "${name}" refused: no vimp.supportsPlayerScenarios; all scenarios are refused`,
        );
      }
      return false;
    }
    return this._vimpPlayer.playScenario(name);
  }

  public stopScenario(): void {
    if (this.scenario !== null) this._vimpPlayer.stopAnimation();
  }

  public get alpha(): number {
    return vimp.supportsEntityVisibility === true ? toEntityAlpha(this._vimpPlayer.alpha) : 255;
  }

  public setAlpha(alpha: number): void {
    if (vimpFeature("supportsEntityVisibility", "VIMPPlayer.setAlpha")) this._vimpPlayer.alpha = toEntityAlpha(alpha);
  }

  public removeFromVehicle(): void {
    this._vimpPlayer.removeFromVehicle();
  }

  private _warnRefused(method: string, applied: boolean): void {
    if (!applied)
      console.warn(`[rock-mod] VIMPPlayer.${method} refused for player ${this.id}; reason in the VIMP server log`);
  }
}
