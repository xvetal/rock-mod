import { type IEntity, type IEntityOptions } from "../entity";
import { type IAppearanceReadiness } from "../IAppearanceReadiness";
import { type IVector3D } from "@shared/common/utils";

export interface IPedOptions extends IEntityOptions {}

/** Offscreen portrait framing and lighting. Angles are in degrees relative to the bust and camera. */
export interface IPedPortraitOptions {
  readonly width?: number;
  readonly height?: number;
  readonly yaw?: number;
  readonly pitch?: number;
  readonly zoom?: number;
  readonly lightYaw?: number;
  readonly lightPitch?: number;
  readonly intensity?: number;
}

export interface IPedPortraitJob {
  /** Transparent PNG for an image's src. Rejects on cancellation, stale appearance or rendering failure. */
  readonly result: Promise<`data:image/png;base64,${string}`>;
  readonly cancel: () => void;
}

/**
 * RockSandbox: local preview peds accept cosmetic changes without networking.
 * The two freemode models require the freemode-clothing pack. Switching models
 * resets the head, colors, clothing and props, but retains tattoos.
 * A live handle or a posed bone does not mean textures have finished loading.
 */
export interface IPed extends IEntity, Partial<IAppearanceReadiness> {
  /** On RockSandbox check this before mutating a ped: authored and server-created NPCs are read-only. */
  readonly isClientMutable?: boolean;
  /** Throws if the host lacks portrait support. Keep the local ped alive until the job settles. */
  renderPortrait(options?: IPedPortraitOptions): IPedPortraitJob;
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
  /** On RockSandbox index 255 clears the slot. Apply colors separately with setHeadOverlayColor. */
  setHeadOverlay(overlayId: number, index: number, opacity: number): void;
  setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void;
  setEyeColor(eyeColor: number): void;
  /** On RockSandbox both indices are 0..63. Only tintable hair texture variants change color. */
  setHairColor(colorId: number, highlightColorId: number): void;
  /** RockSandbox: restore the selected hair texture without replacing the preview ped. */
  readonly clearHairColor?: () => void;
  setComponentVariation(componentId: number, drawableId: number, textureId: number, paletteId: number): void;
  setPropertyVariation(componentId: number, drawableId: number, textureId: number, attach: boolean): void;
  clearProp(componentId: number): void;

  getBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D;
  /** A real posed joint, or null while presentation is loading. Native errors propagate. */
  tryGetBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D | null;

  clearTasks(): void;
  taskPlayAnim(
    dictionary: string,
    name: string,
    blendInSpeed: number,
    blendOutSpeed: number,
    duration: number,
    flag: number,
    playbackRate: number,
  ): void;
  taskGoToCoordAnyMeans(
    x: number,
    y: number,
    z: number,
    speed: number,
    walkingStyle?: number,
    drivingFlags?: number,
  ): void;
  stopAnim(dictionary: string, name: string, blendOutSpeed: number): void;
  setBlockingOfNonTemporaryEvents(blocking: boolean): void;
}
