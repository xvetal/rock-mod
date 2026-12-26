import { type IEntity, type IEntityOptions } from "../entity";
import { type IAppearanceReadiness } from "../IAppearanceReadiness";
import { type IVehicle } from "../vehicle";
import { type IVector3D } from "@shared/common/utils";

export interface IPlayerOptions extends IEntityOptions {}

/**
 * RockSandbox: cosmetic setters affect this client's view of a streamed player,
 * not the server or other clients. Freemode rendering requires freemode-clothing.
 * Remote overrides end on stream-out. A model change resets head settings,
 * colors, clothing and props, but retains tattoos. Textures load asynchronously.
 */
export interface IPlayer extends IEntity, Partial<IAppearanceReadiness> {
  /** Membership in the connection roster, independent of stream range. */
  get isConnected(): boolean;
  get name(): string;
  get health(): number;
  get armour(): number;
  get isDead(): boolean;
  get vehicle(): IVehicle | null;

  get isVoice3DEnabled(): boolean;
  get voiceVolume(): number;
  /** RockSandbox: local voice transmission or the remote speaker indicator, not a held key. */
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

  /** On RockSandbox a blended head is required to show face features, eye color and face overlays. */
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
  /** Unlike a preview ped, a player requires both colors. On RockSandbox index 255 clears the slot. */
  setHeadOverlay(overlayId: number, index: number, opacity: number, firstColor: number, secondColor: number): void;
  setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void;
  setEyeColor(eyeColor: number): void;
  /** On RockSandbox both indices are 0..63. Only tintable hair texture variants change color. */
  setHairColor(colorId: number, highlightColorId: number): void;
  /** RockSandbox: clear both local tints. Server-owned appearance still takes precedence. */
  readonly clearHairColor?: () => void;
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
}
