import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IPlayer } from "@RockMod/client/entities";
import { type RageVehicle } from "@RockMod/client/entities/ragemp/vehicle/RageVehicle";
import { RockMod } from "@RockMod/client/RockMod";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { waitForEntityHandle } from "../../../internal/waitUntil";
import { RagePedNatives } from "../entity/RagePedNatives";
import { localClientControl } from "../../common/player/PlayerControlSync";
import { rageScriptVoiceVolumes } from "./RageVoiceProximitySync";

interface IRagePlayerOptions extends IRageEntityOptions<PlayerMp> {}

export class RagePlayer extends RageEntity<PlayerMp> implements IPlayer {
  public get name(): string {
    return this.mpEntity.name;
  }

  public get health(): number {
    return this.mpEntity.health;
  }

  public get armour(): number {
    return this.mpEntity.armour;
  }

  public get isDead(): boolean {
    return this.mpEntity.health <= 0;
  }

  public get isShooting(): boolean {
    return this.mpEntity.isShooting();
  }

  public constructor(options: IRagePlayerOptions) {
    super(options);
  }

  public override freezePosition(freeze: boolean): void {
    if (this.isLocalPlayer) localClientControl.frozen = freeze;
    super.freezePosition(freeze);
  }

  public override setInvincible(invincible: boolean): void {
    if (this.isLocalPlayer) localClientControl.invincible = invincible;
    super.setInvincible(invincible);
  }

  public override setCollision(collision: boolean, keepPhysics: boolean): void {
    if (this.isLocalPlayer) {
      localClientControl.collisionDisabled = !collision;
      localClientControl.keepPhysics = keepPhysics;
    }
    super.setCollision(collision, keepPhysics);
  }

  public get vehicle(): RageVehicle | null {
    const vehicle = this.mpEntity.vehicle;

    if (!vehicle) {
      return null;
    }

    return RockMod.instance.vehicles.getByID(vehicle.id) as RageVehicle;
  }

  public get isVoice3DEnabled(): boolean {
    return Boolean(this.mpEntity.voice3d);
  }

  /** The script volume; the game volume is faded by distance on top of it. */
  public get voiceVolume(): number {
    return rageScriptVoiceVolumes.get(this.mpEntity.remoteId) ?? 1;
  }

  public get isVoiceActive(): boolean {
    return this.mpEntity.isVoiceActive;
  }

  public setVoice3D(enable: boolean): void {
    this.mpEntity.voice3d = enable;
  }

  public setVoiceVolume(volume: number): void {
    rageScriptVoiceVolumes.set(this.mpEntity.remoteId, Math.max(0, Number(volume) || 0));
  }

  public get isReloading(): boolean {
    return this.mpEntity.isReloading();
  }

  public get weapon(): number {
    return this.mpEntity.weapon;
  }

  public getAmmoInClip(weapon: number): number {
    return this.mpEntity.getAmmoInClip(weapon);
  }

  public getWeaponAmmo(weapon: number): number {
    return mp.game.weapon.getAmmoInPed(this.mpEntity.handle, weapon);
  }

  public getBoneIndex(boneId: number): number {
    return this.mpEntity.getBoneIndex(boneId);
  }

  public setDecoration(collection: string, overlay: string): void {
    const collectionHash = mp.game.joaat(collection);
    const overlayHash = mp.game.joaat(overlay);

    this.mpEntity.setDecoration(collectionHash, overlayHash);
  }

  public removeDecoration(collection: string, overlay: string): void {
    const collectionHash = mp.game.joaat(collection);
    const overlayHash = mp.game.joaat(overlay);

    // @ts-expect-error TODO test if this works
    this.mpEntity.removeDecoration(collectionHash, overlayHash);
  }

  public clearDecorations(): void {
    this.mpEntity.clearDecorations();
  }

  public setHeadBlendData(
    shapeFirstId: number,
    shapeSecondId: number,
    shapeThirdId: number,
    skinFirstId: number,
    skinSecondId: number,
    skinThirdId: number,
    shapeMix: number,
    skinMix: number,
    thirdMix: number,
    isParent: boolean,
  ): void {
    this.mpEntity.setHeadBlendData(
      shapeFirstId,
      shapeSecondId,
      shapeThirdId,
      skinFirstId,
      skinSecondId,
      skinThirdId,
      shapeMix,
      skinMix,
      thirdMix,
      isParent,
    );
  }

  public setFaceFeature(index: number, value: number): void {
    this.mpEntity.setFaceFeature(index, value);
  }

  public setHeadOverlay(
    overlayId: number,
    index: number,
    opacity: number,
    firstColor: number,
    secondColor: number,
  ): void {
    this.mpEntity.setHeadOverlay(overlayId, index, opacity, firstColor, secondColor);
  }

  public setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void {
    this.mpEntity.setHeadOverlayColor(overlayId, colorTypeId, firstColor, secondColor);
  }

  public setEyeColor(eyeColor: number): void {
    this.mpEntity.setEyeColor(eyeColor);
  }

  public setHairColor(colorId: number, highlightColorId: number): void {
    this.mpEntity.setHairColor(colorId, highlightColorId);
  }

  public setComponentVariation(componentId: number, drawableId: number, textureId: number, paletteId: number): void {
    this.mpEntity.setComponentVariation(componentId, drawableId, textureId, paletteId);
  }

  public setPropertyVariation(componentId: number, drawableId: number, textureId: number, attach: boolean): void {
    this.mpEntity.setPropIndex(componentId, drawableId, textureId, attach);
  }

  public clearProp(componentId: number): void {
    this.mpEntity.clearProp(componentId);
  }

  public get isLocalPlayer(): boolean {
    return mp.players.local.id === this.mpEntity.id;
  }

  public clearTasks(): void {
    this.mpEntity.clearTasks();
  }

  public clearTasksImmediately(): void {
    mp.game.task.clearPedTasksImmediately(this.handle);
  }

  public stopAnim(dictionary: string, name: string, blendOutSpeed: number): void {
    mp.game.task.stopAnimTask(this.handle, dictionary, name, blendOutSpeed);
  }

  public resetMovementClipset(blendDuration: number): void {
    this.mpEntity.resetMovementClipset(blendDuration);
  }

  public setMovementClipset(clipset: string, speed: number): void {
    this.mpEntity.setMovementClipset(clipset, speed);
  }

  public taskEnterVehicle(
    vehicleHandle: number,
    timeout: number,
    seat: number,
    speed: number,
    flag: number,
    p6: number,
  ): void {
    this.mpEntity.taskEnterVehicle(vehicleHandle, timeout, seat, speed, flag, p6);
  }

  public taskPlayAnim(
    dictionary: string,
    name: string,
    blendInSpeed: number,
    blendOutSpeed: number,
    duration: number,
    flag: number,
    playbackRate: number,
    lockX: boolean,
    lockY: boolean,
    lockZ: boolean,
  ): void {
    this.mpEntity.taskPlayAnim(
      dictionary,
      name,
      blendInSpeed,
      blendOutSpeed,
      duration,
      flag,
      playbackRate,
      lockX,
      lockY,
      lockZ,
    );
  }

  public taskSwapWeapon(): void {
    this.mpEntity.taskSwapWeapon(true);
  }

  public getBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this.mpEntity.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public setNoCollision(otherHandle: number, thisFrameOnly: boolean): void {
    this.mpEntity.setNoCollision(otherHandle, thisFrameOnly);
  }

  public tryGetBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D | null {
    return this.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
  }

  public whenReady(timeoutMs?: number): Promise<boolean> {
    return waitForEntityHandle(this, timeoutMs);
  }

  public setVelocity(x: number, y: number, z: number): void {
    RagePedNatives.setVelocity(this.handle, x, y, z);
  }

  public setFacialIdleAnim(animName: string | null): void {
    RagePedNatives.setFacialIdleAnim(this.handle, animName);
  }

  public setCanHeadIk(canHeadIk: boolean): void {
    RagePedNatives.setCanHeadIk(this.handle, canHeadIk);
  }

  public setCanPlayAmbientAnims(canPlay: boolean): void {
    RagePedNatives.setCanPlayAmbientAnims(this.handle, canPlay);
  }

  public clearLookAt(): void {
    RagePedNatives.clearLookAt(this.handle);
  }

  public getComponentDrawable(componentId: number): number {
    return RagePedNatives.getComponentDrawable(this.handle, componentId);
  }

  public getComponentTexture(componentId: number): number {
    return RagePedNatives.getComponentTexture(this.handle, componentId);
  }

  public getPropDrawable(propId: number): number {
    return RagePedNatives.getPropDrawable(this.handle, propId);
  }

  public getPropTexture(propId: number): number {
    return RagePedNatives.getPropTexture(this.handle, propId);
  }
}
