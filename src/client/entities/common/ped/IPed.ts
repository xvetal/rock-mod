import { type IEntity, type IEntityOptions } from "../entity";
import { type IVector3D } from "@shared/common/utils";

export interface IPedOptions extends IEntityOptions {}

export interface IPed extends IEntity {
  /** False when model/transform changes arrive through native server replication. */
  readonly isClientMutable?: boolean;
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
  setHeadOverlay(overlayId: number, index: number, opacity: number): void;
  setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void;
  setEyeColor(eyeColor: number): void;
  setHairColor(colorId: number, highlightColorId: number): void;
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

  /** Resolves `true` once the ped has a game handle (created or streamed in), `false` after `timeoutMs`. */
  whenReady(timeoutMs?: number): Promise<boolean>;
  /** Teleports without the spawn offset. Setters below are no-ops while the ped has no handle. */
  setCoordsNoOffset(x: number, y: number, z: number): void;
  /** Keeps the game from cleaning the ped up. */
  setAsMissionEntity(): void;
  setCanRagdoll(canRagdoll: boolean): void;
  setConfigFlag(flag: number, value: boolean): void;
  isInWater(): boolean;

  getComponentDrawable(componentId: number): number;
  getComponentTexture(componentId: number): number;
  getPropDrawable(propId: number): number;
  getPropTexture(propId: number): number;
  getNumberOfDrawableVariations(componentId: number): number;
}
