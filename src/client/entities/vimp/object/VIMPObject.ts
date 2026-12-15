/* eslint-disable @typescript-eslint/no-unused-vars */
import { type Object as VimpObject } from "@vimp-mp/types/client";
import { BaseObjectType } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBaseObject } from "../../common/baseObject/IBaseObject";
import { type IObject } from "../../common/object/IObject";
import { waitForEntityHandle } from "../../../internal/waitUntil";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { VIMPEntityDimensionState, vimpLocalDimension } from "../dimension/VIMPLocalDimension";

export class VIMPObject implements IObject {
  private _destroyed = false;

  private readonly _dimensionState: VIMPEntityDimensionState | null = null;

  public constructor(
    private readonly _vimpObject: VimpObject,
    private readonly _onDestroy: (object: VIMPObject) => void = () => {},
  ) {
    // Server entities are filtered by the server streamer; only client-created ones follow the local dimension.
    if (!_vimpObject.isRemote) {
      this._dimensionState = new VIMPEntityDimensionState(_vimpObject);
      vimpLocalDimension.add(this);
    }
  }

  public get id(): number {
    return this._vimpObject.id;
  }

  public get remoteId(): number | null {
    return this._vimpObject.remoteId;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Object;
  }

  public get isExists(): boolean {
    return !this._destroyed && this._vimpObject.isExists;
  }

  public get handle(): number {
    return this._normalizeHandle(this._vimpObject.handle);
  }

  public destroy(): void {
    if (this._destroyed) return;
    if (this._vimpObject.isRemote) {
      reportUnsupportedOnce(
        `destroy:object:${this.remoteId}`,
        `VIMPObject.destroy(): object ${this.remoteId} is server-owned and stays in the world; destroy it on the server.`,
      );
      return;
    }
    this._destroyed = true;
    vimpLocalDimension.delete(this);
    this._vimpObject.destroy();
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    const { x, y, z } = this._vimpObject.position;
    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._vimpObject.dimension;
  }

  public setPosition(value: IVector3D): void {
    this._vimpObject.setPosition(value);
  }

  public setDimension(value: number): void {
    this._vimpObject.setDimension(value);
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
    this._vimpObject.setCoords(xPos, yPos, zPos, xAxis, yAxis, zAxis, clearArea);
  }

  public get model(): number {
    return this._vimpObject.model;
  }

  public get heading(): number {
    return this._vimpObject.heading;
  }

  public setHeading(heading: number): void {
    this._vimpObject.setHeading(heading);
  }

  public setModel(value: string): void {
    if (this._vimpObject.isRemote) {
      reportUnsupportedOnce(
        `setModel:object:${this.remoteId}`,
        `VIMPObject.setModel("${value}"): object ${this.remoteId} is server-owned; change its model on the server.`,
      );
      return;
    }
    this._vimpObject.setModel(value);
  }

  public get rotation(): Vector3D {
    const { x, y, z } = this._vimpObject.rotation;
    return new Vector3D(x, y, z);
  }

  public get forwardVector(): Vector3D {
    const { x, y, z } = this._vimpObject.forwardVector;
    return new Vector3D(x, y, z);
  }

  public setRotation(value: IVector3D): void {
    this._vimpObject.setRotation(value);
  }

  public freezePosition(freeze: boolean): void {
    if (this._dimensionState) this._dimensionState.freezePosition(freeze);
    else this._vimpObject.freezePosition(freeze);
  }

  public setCollision(collision: boolean, keepPhysics: boolean): void {
    if (this._dimensionState) this._dimensionState.setCollision(collision, keepPhysics);
    else this._vimpObject.setCollision(collision, keepPhysics);
  }

  public setInvincible(invincible: boolean): void {
    this._vimpObject.setInvincible(invincible);
  }

  public setVisible(visible: boolean): void {
    if (this._dimensionState) this._dimensionState.setVisible(visible);
    else this._vimpObject.setVisible(visible);
  }

  public setAlpha(alpha: number): void {
    this._vimpObject.setAlpha(alpha);
  }

  public get alpha(): number {
    return this._vimpObject.alpha;
  }

  public resetAlpha(): void {
    this._vimpObject.resetAlpha();
  }

  /** Hides or shows a client-created entity when the local player changes dimension. */
  public applyDimensionVisibility(seen: boolean): void {
    this._dimensionState?.apply(seen);
  }

  public getOffsetFromInWorldCoords(offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    const { x, y, z } = this._vimpObject.getOffsetFromInWorldCoords(offsetX, offsetY, offsetZ);
    return new Vector3D(x, y, z);
  }

  public getBoneIndexByName(boneName: string): number {
    return this._vimpObject.getBoneIndexByName(boneName);
  }

  public getWorldPositionOfBone(boneIndex: number): IVector3D {
    const { x, y, z } = this._vimpObject.getWorldPositionOfBone(boneIndex);
    return new Vector3D(x, y, z);
  }

  public getVariable(name: string): unknown | null {
    const remoteId = this.remoteId;
    if (remoteId === null) return null;

    const value = vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Object, remoteId, name);
    return value === undefined ? null : value;
  }

  public getSyncedMeta(key: string): unknown | undefined {
    const remoteId = this.remoteId;
    if (remoteId === null) return undefined;

    return vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Object, remoteId, key);
  }

  public hasSyncedMeta(key: string): boolean {
    const remoteId = this.remoteId;
    if (remoteId === null) return false;

    return vimp.entities.hasStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Object, remoteId, key);
  }

  public getSyncedMetaKeys(): readonly string[] {
    const remoteId = this.remoteId;
    if (remoteId === null) return [];

    return vimp.entities.getStreamSyncedMetaKeys(vimp.entities.ENTITY_TYPE.Object, remoteId);
  }

  public attachTo(
    entity: Handle,
    boneIndex: number,
    xPos: number,
    yPos: number,
    zPos: number,
    xRot: number,
    yRot: number,
    zRot: number,
    useSoftPinning: boolean,
    collision: boolean,
    isPed: boolean,
    vertexIndex: number,
    fixedRot: boolean,
  ): void {
    this._vimpObject.attachTo(
      entity,
      boneIndex,
      xPos,
      yPos,
      zPos,
      xRot,
      yRot,
      zRot,
      useSoftPinning,
      collision,
      isPed,
      vertexIndex,
      fixedRot,
    );
  }

  public isAttachedTo(entity: number): boolean {
    return this._vimpObject.isAttachedTo(entity);
  }

  public whenReady(timeoutMs?: number): Promise<boolean> {
    return waitForEntityHandle(this, timeoutMs);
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
    this._vimpObject.attachToEntity(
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
    this._vimpObject.detach(useDetachVelocity, collision);
  }

  public getSpeed(): number {
    return this._vimpObject.getSpeed();
  }

  public isPlayingAnim(dictionary: string, name: string, taskFlag: number): boolean {
    return this._vimpObject.isPlayingAnim(dictionary, name, taskFlag);
  }

  private _normalizeHandle(value: number): number {
    const handle = Number(value);
    return Number.isFinite(handle) && handle > 0 ? Math.trunc(handle) : 0;
  }
}
