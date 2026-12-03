import { BaseObjectType } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type Ped as VimpPed } from "@vimp-mp/types/client";
import { type IBaseObject } from "../../common/baseObject/IBaseObject";
import { type IPed } from "../../common/ped/IPed";
import { waitForEntityHandle } from "../../../internal/waitUntil";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { VIMPEntityDimensionState, vimpLocalDimension } from "../dimension/VIMPLocalDimension";

export class VIMPPed implements IPed {
  private _destroyed = false;

  private readonly _dimensionState: VIMPEntityDimensionState | null = null;

  public constructor(
    private readonly _vimpPed: VimpPed,
    private readonly _onDestroy: (ped: VIMPPed) => void = () => {},
  ) {
    // Server entities are filtered by the server streamer; only client-created ones follow the local dimension.
    if (!_vimpPed.isRemote) {
      this._dimensionState = new VIMPEntityDimensionState(_vimpPed);
      vimpLocalDimension.add(this);
    }
  }

  public get id(): number {
    return this._vimpPed.id;
  }

  public get remoteId(): number | null {
    return this._vimpPed.remoteId;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Ped;
  }

  public get isExists(): boolean {
    return !this._destroyed && this._vimpPed.isAlive;
  }

  public get handle(): number {
    return this._vimpPed.handle;
  }

  public destroy(): void {
    if (this._destroyed) return;
    if (this._vimpPed.isRemote) {
      reportUnsupportedOnce(
        `destroy:ped:${this.remoteId}`,
        `VIMPPed.destroy(): ped ${this.remoteId} is server-owned and stays in the world; destroy it on the server.`,
      );
      return;
    }
    this._destroyed = true;
    vimpLocalDimension.delete(this);
    this._vimpPed.destroy();
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    const { x, y, z } = this._vimpPed.position;
    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._vimpPed.dimension;
  }

  public setPosition(value: IVector3D): void {
    this._vimpPed.setPosition(value);
  }

  public setDimension(value: number): void {
    this._vimpPed.setDimension(value);
    vimpLocalDimension.refresh(this);
  }

  public setCoords(
    xPos: number,
    yPos: number,
    zPos: number,
    xAxis: boolean,
    yAxis: boolean,
    zAxis: boolean,
    clearArea: boolean,
  ): void {
    this._vimpPed.setCoords(xPos, yPos, zPos, xAxis, yAxis, zAxis, clearArea);
  }

  public get model(): number {
    return this._vimpPed.model;
  }

  public get heading(): number {
    return this._vimpPed.heading;
  }

  public setHeading(heading: number): void {
    this._vimpPed.setHeading(heading);
  }

  public setModel(value: string): void {
    if (this._vimpPed.isRemote) {
      // VIMP only rewrites the cached model of a server ped; the game ped keeps the old one.
      reportUnsupportedOnce(
        `setModel:ped:${this.remoteId}`,
        `VIMPPed.setModel("${value}"): ped ${this.remoteId} is server-owned; change its model on the server.`,
      );
      return;
    }
    this._vimpPed.setModel(value);
  }

  public get rotation(): Vector3D {
    const { x, y, z } = this._vimpPed.rotation;
    return new Vector3D(x, y, z);
  }

  public setRotation(value: IVector3D): void {
    this._vimpPed.setRotation(value);
  }

  public get forwardVector(): Vector3D {
    const { x, y, z } = this._vimpPed.forwardVector;
    return new Vector3D(x, y, z);
  }

  public freezePosition(freeze: boolean): void {
    if (this._dimensionState) this._dimensionState.freezePosition(freeze);
    else this._vimpPed.freezePosition(freeze);
  }

  public setCollision(collision: boolean, keepPhysics: boolean): void {
    if (this._dimensionState) this._dimensionState.setCollision(collision, keepPhysics);
    else this._vimpPed.setCollision(collision, keepPhysics);
  }

  public setInvincible(invincible: boolean): void {
    this._vimpPed.setInvincible(invincible);
  }

  public setVisible(visible: boolean): void {
    if (this._dimensionState) this._dimensionState.setVisible(visible);
    else this._vimpPed.setVisible(visible);
  }

  public setAlpha(alpha: number): void {
    this._vimpPed.setAlpha(alpha);
  }

  public get alpha(): number {
    return this._vimpPed.alpha;
  }

  public resetAlpha(): void {
    this._vimpPed.resetAlpha();
  }

  /** Hides or shows a client-created entity when the local player changes dimension. */
  public applyDimensionVisibility(seen: boolean): void {
    this._dimensionState?.apply(seen);
  }

  public getOffsetFromInWorldCoords(offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this._vimpPed.getOffsetFromInWorldCoords(offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public getBoneIndexByName(boneName: string): number {
    return this._vimpPed.getBoneIndexByName(boneName);
  }

  public getWorldPositionOfBone(boneIndex: number): IVector3D {
    const { x, y, z } = this._vimpPed.getWorldPositionOfBone(boneIndex);
    return new Vector3D(x, y, z);
  }

  public getVariable(name: string): unknown | null {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return null;
    }

    const value = vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Ped, remoteId, name);
    return value === undefined ? null : value;
  }

  public getSyncedMeta(key: string): unknown | undefined {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return undefined;
    }

    return vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Ped, remoteId, key);
  }

  public hasSyncedMeta(key: string): boolean {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return false;
    }

    return vimp.entities.hasStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Ped, remoteId, key);
  }

  public getSyncedMetaKeys(): readonly string[] {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return [];
    }

    return vimp.entities.getStreamSyncedMetaKeys(vimp.entities.ENTITY_TYPE.Ped, remoteId);
  }

  public attachToEntity(
    target: IBaseObject,
    boneIndex: number,
    offset: IVector3D,
    rotation: IVector3D,
    p9: boolean,
    useSoftPinning: boolean,
    collision: boolean,
    isPed: boolean,
    vertexIndex: number,
    fixedRot: boolean,
  ): void {
    this._vimpPed.attachToEntity(
      target,
      boneIndex,
      offset,
      rotation,
      p9,
      useSoftPinning,
      collision,
      isPed,
      vertexIndex,
      fixedRot,
    );
  }

  public detach(useDetachVelocity: boolean, collision: boolean): void {
    this._vimpPed.detach(useDetachVelocity, collision);
  }

  public getSpeed(): number {
    return this._vimpPed.getSpeed();
  }

  public isPlayingAnim(dictionary: string, name: string, taskFlag: number): boolean {
    return this._vimpPed.isPlayingAnim(dictionary, name, taskFlag);
  }

  public setDecoration(collection: string, overlay: string): void {
    this._vimpPed.setDecoration(collection, overlay);
  }

  public removeDecoration(collection: string, overlay: string): void {
    this._vimpPed.removeDecoration(collection, overlay);
  }

  public clearDecorations(): void {
    this._vimpPed.clearDecorations();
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
    this._vimpPed.setHeadBlendData(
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
    this._vimpPed.setFaceFeature(index, value);
  }

  public setHeadOverlay(overlayId: number, index: number, opacity: number): void {
    this._vimpPed.setHeadOverlay(overlayId, index, opacity);
  }

  public setHeadOverlayColor(overlayId: number, colorTypeId: number, firstColor: number, secondColor: number): void {
    this._vimpPed.setHeadOverlayColor(overlayId, colorTypeId, firstColor, secondColor);
  }

  public setEyeColor(eyeColor: number): void {
    this._vimpPed.setEyeColor(eyeColor);
  }

  public setHairColor(colorId: number, highlightColorId: number): void {
    this._vimpPed.setHairColor(colorId, highlightColorId);
  }

  public setComponentVariation(componentId: number, drawableId: number, textureId: number, paletteId: number): void {
    this._vimpPed.setComponentVariation(componentId, drawableId, textureId, paletteId);
  }

  public setPropertyVariation(componentId: number, drawableId: number, textureId: number, attach: boolean): void {
    this._vimpPed.setPropertyVariation(componentId, drawableId, textureId, attach);
  }

  public clearProp(componentId: number): void {
    this._vimpPed.clearProp(componentId);
  }

  public getBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this._vimpPed.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public tryGetBoneCoords(boneId: number, offsetX: number, offsetY: number, offsetZ: number): IVector3D | null {
    if (!this.isExists || this._vimpPed.handle === 0) return null;
    return this.getBoneCoords(boneId, offsetX, offsetY, offsetZ);
  }

  public clearTasks(): void {
    this._vimpPed.clearTasks();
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
    this._vimpPed.taskPlayAnim(dictionary, name, blendInSpeed, blendOutSpeed, duration, flag, playbackRate);
  }

  public taskGoToCoordAnyMeans(
    x: number,
    y: number,
    z: number,
    speed: number,
    walkingStyle?: number,
    drivingFlags?: number,
  ): void {
    this._vimpPed.taskGoToCoordAnyMeans(x, y, z, speed, walkingStyle, drivingFlags);
  }

  public stopAnim(dictionary: string, name: string, blendOutSpeed: number): void {
    this._vimpPed.stopAnim(dictionary, name, blendOutSpeed);
  }

  public setBlockingOfNonTemporaryEvents(blocking: boolean): void {
    this._vimpPed.setBlockingOfNonTemporaryEvents(blocking);
  }

  public whenReady(timeoutMs?: number): Promise<boolean> {
    return waitForEntityHandle(this, timeoutMs);
  }

  public setCoordsNoOffset(x: number, y: number, z: number): void {
    const handle = this.handle;
    if (handle) vimp.natives.entity.setEntityCoordsNoOffset(handle, x, y, z, false, false, false);
  }

  public setAsMissionEntity(): void {
    const handle = this.handle;
    if (handle) vimp.natives.entity.setEntityAsMissionEntity(handle, true, true);
  }

  public setCanRagdoll(canRagdoll: boolean): void {
    const handle = this.handle;
    if (handle) vimp.natives.ped.setPedCanRagdoll(handle, canRagdoll);
  }

  public setConfigFlag(flag: number, value: boolean): void {
    const handle = this.handle;
    if (handle) vimp.natives.ped.setPedConfigFlag(handle, flag, value);
  }

  public isInWater(): boolean {
    const handle = this.handle;
    return handle ? vimp.natives.entity.isEntityInWater(handle) : false;
  }

  // Without a handle VIMP peds throw; answer like VIMP players do (0, props -1).
  public getComponentDrawable(componentId: number): number {
    return this.handle ? this._vimpPed.getComponentDrawable(componentId) : 0;
  }

  public getComponentTexture(componentId: number): number {
    return this.handle ? this._vimpPed.getComponentTexture(componentId) : 0;
  }

  public getPropDrawable(propId: number): number {
    return this.handle ? this._vimpPed.getPropDrawable(propId) : -1;
  }

  public getPropTexture(propId: number): number {
    return this.handle ? this._vimpPed.getPropTexture(propId) : -1;
  }

  public getNumberOfDrawableVariations(componentId: number): number {
    return this.handle ? this._vimpPed.getNumberOfDrawableVariations(componentId) : 0;
  }
}
