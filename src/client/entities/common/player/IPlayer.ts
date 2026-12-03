import { type IEntity, type IEntityOptions } from "../entity";
import { type IVehicle } from "../vehicle";
import { type IVector3D } from "@shared/common/utils";

export interface IPlayerOptions extends IEntityOptions {}

export interface IPlayer extends IEntity {
  get name(): string;
  get health(): number;
  get armour(): number;
  get isDead(): boolean;
  /** Shooting right now or a moment ago; for remote players it follows their replicated shots. */
  get isShooting(): boolean;
  get vehicle(): IVehicle | null;

  get isVoice3DEnabled(): boolean;
  get voiceVolume(): number;
  get isVoiceActive(): boolean;
  setVoice3D(enable: boolean): void;
  setVoiceVolume(volume: number): void;

  get isReloading(): boolean;
  get weapon(): number;
  getAmmoInClip(weapon: number): number;
  getWeaponAmmo(weapon: number): number;

  getBoneIndex(boneId: number): number;

  setDecoration(collection: string, overlay: string): void;
  removeDecoration(collection: string, overlay: string): void;
  clearDecorations(): void;

  setHeadBlendData(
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
  ): void;
  setFaceFeature(index: number, value: number): void;
  setHeadOverlay(overlayId: number, index: number, opacity: number, firstColor: number, secondColor: number): void;
  setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void;
  setEyeColor(eyeColor: number): void;
  setHairColor(colorId: number, highlightColorId: number): void;
  setComponentVariation(componentId: number, drawableId: number, textureId: number, paletteId: number): void;
  setPropertyVariation(componentId: number, drawableId: number, textureId: number, attach: boolean): void;
  clearProp(componentId: number): void;

  get isLocalPlayer(): boolean;

  taskSwapWeapon(): void;
  taskEnterVehicle(vehicleHandle: number, timeout: number, seat: number, speed: number, flag: number, p6: number): void;
  clearTasks(): void;
  clearTasksImmediately(): void;
  taskPlayAnim(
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
  ): void;
  stopAnim(dictionary: string, name: string, blendOutSpeed: number): void;

  setMovementClipset(clipset: string, speed: number): void;
  resetMovementClipset(blendDuration: number): void;

  getBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D;
  /** A real posed joint, or null while presentation is loading. Native errors propagate. */
  tryGetBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D | null;

  setNoCollision(otherHandle: number, thisFrameOnly: boolean): void;

  /** Resolves `true` once the player's ped has a game handle (local or streamed in), `false` after `timeoutMs`. */
  whenReady(timeoutMs?: number): Promise<boolean>;
  /** Setters below are no-ops while the ped has no handle. */
  setVelocity(x: number, y: number, z: number): void;
  /** Overrides the idle facial animation of the ped's own facial dictionary; `null` clears it. */
  setFacialIdleAnim(animName: string | null): void;
  setCanHeadIk(canHeadIk: boolean): void;
  setCanPlayAmbientAnims(canPlay: boolean): void;
  clearLookAt(): void;

  getComponentDrawable(componentId: number): number;
  getComponentTexture(componentId: number): number;
  getPropDrawable(propId: number): number;
  getPropTexture(propId: number): number;
}
