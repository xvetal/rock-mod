import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IPed, type IPedPortraitOptions } from "../../common";
import { type IVector3D, Vector3D } from "@shared/common/utils";

export interface IRagePedOptions extends IRageEntityOptions<PedMp> {}

export class RagePed extends RageEntity<PedMp> implements IPed {
  public constructor(options: IRagePedOptions) {
    super(options);
  }

  public renderPortrait(options?: IPedPortraitOptions): never {
    void options;
    throw new Error("[RAGE:MP] ped.renderPortrait is not supported");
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

  public setHeadOverlay(overlayId: number, index: number, opacity: number): void {
    this.mpEntity.setHeadOverlay(overlayId, index, opacity);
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

  public getBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this.mpEntity.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public tryGetBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D | null {
    return this.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
  }

  public clearTasks(): void {
    this.mpEntity.clearTasks();
  }

  public taskPlayAnim(
    dictionary: string,
    name: string,
    blendInSpeed: number,
    blendOutSpeed: number,
    duration: number,
    flag: number,
    playbackRate: number,
  ): void {
    this.mpEntity.taskPlayAnim(
      dictionary,
      name,
      blendInSpeed,
      blendOutSpeed,
      duration,
      flag,
      playbackRate,
      false,
      false,
      false,
    );
  }

  public stopAnim(dictionary: string, name: string, blendOutSpeed: number): void {
    mp.game.task.stopAnimTask(this.handle, dictionary, name, blendOutSpeed);
  }

  public taskGoToCoordAnyMeans(
    x: number,
    y: number,
    z: number,
    speed: number,
    walkingStyle: number = 786603,
    drivingFlags: number = 0xbf800000,
  ): void {
    mp.game.task.goToCoordAnyMeans(this.handle, x, y, z, speed, 0, false, walkingStyle, drivingFlags);
  }

  public setBlockingOfNonTemporaryEvents(blocking: boolean): void {
    // BLOCKING_OF_NON_TEMPORARY_EVENTS — no RAGEMP wrapper, invoke native by hash
    mp.game.invoke("0x9F8AA94D6D97DBF4", this.handle, blocking);
  }
}
