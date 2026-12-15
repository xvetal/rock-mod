import { type Object as VimpObject } from "@vimp-mp/types/client";
import { BaseObjectType } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBaseObject } from "../../common/baseObject/IBaseObject";
import { type IObject } from "../../common/object/IObject";
import { waitForEntityHandle } from "../../../internal/waitUntil";

type Attachment =
  | { kind: "handle"; args: Parameters<IObject["attachTo"]> }
  | { kind: "entity"; args: Parameters<IObject["attachToEntity"]> };

function toModelHash(model: string | number): number {
  return (typeof model === "number" ? model : vimp.natives.misc.getHashKey(model)) >>> 0;
}

/**
 * A client-created object that exists while the game entity is streamed in and out by distance, as on RAGE.
 * The wrapper keeps its id and state; the game entity is created near the player and deleted far from him.
 */
export class VIMPLocalObject implements IObject {
  private _inner: VimpObject | null = null;

  private _destroyed = false;

  private _model: number;

  private _position: Vector3D;

  private _rotation: Vector3D;

  private _dimension: number;

  private _alpha: number;

  private _visible = true;

  private _frozen: boolean | null = null;

  private _invincible: boolean | null = null;

  private _collision: { collision: boolean; keepPhysics: boolean } | null = null;

  private _attachment: Attachment | null = null;

  public constructor(
    private readonly _id: number,
    model: string | number,
    position: IVector3D,
    rotation: IVector3D,
    dimension: number,
    alpha: number,
    private readonly _onDestroy: (object: VIMPLocalObject) => void,
  ) {
    this._model = toModelHash(model);
    this._position = new Vector3D(position.x, position.y, position.z);
    this._rotation = new Vector3D(rotation.x, rotation.y, rotation.z);
    this._dimension = dimension;
    this._alpha = alpha;
  }

  public get id(): number {
    return this._id;
  }

  public get remoteId(): null {
    return null;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Object;
  }

  public get isExists(): boolean {
    return !this._destroyed;
  }

  public get isStreamed(): boolean {
    return this._inner !== null;
  }

  /** Attached objects stay spawned: their place follows the parent, not the cached position. */
  public get isAttached(): boolean {
    return this._attachment !== null;
  }

  public get handle(): number {
    const handle = Number(this._inner?.handle ?? 0);
    return Number.isFinite(handle) && handle > 0 ? Math.trunc(handle) : 0;
  }

  /** Creates the game entity and replays the wrapper state on it. */
  public spawn(): boolean {
    if (this._destroyed || this._inner) return false;
    const inner = vimp.objects.create(this._model, this._position, this._rotation, {
      dimension: this._dimension,
      alpha: this._alpha,
    });
    if (!inner) return false;
    this._inner = inner;
    if (!this._visible) inner.setVisible(false);
    if (this._frozen !== null) inner.freezePosition(this._frozen);
    if (this._collision) inner.setCollision(this._collision.collision, this._collision.keepPhysics);
    if (this._invincible !== null) inner.setInvincible(this._invincible);
    if (this._attachment) this._applyAttachment(inner, this._attachment);
    return true;
  }

  /** Deletes the game entity, keeping where physics left it. */
  public despawn(): boolean {
    const inner = this._inner;
    if (!inner) return false;
    if (!this._attachment && inner.handle) this._captureTransform(inner);
    this._inner = null;
    inner.destroy();
    return true;
  }

  public destroy(): void {
    if (this._destroyed) return;
    this.despawn();
    this._destroyed = true;
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    if (this._inner?.handle) {
      const { x, y, z } = this._inner.position;
      return new Vector3D(x, y, z);
    }
    return new Vector3D(this._position.x, this._position.y, this._position.z);
  }

  public get dimension(): number {
    return this._dimension;
  }

  public setPosition(value: IVector3D): void {
    this._position = new Vector3D(value.x, value.y, value.z);
    this._inner?.setPosition(value);
  }

  public setDimension(value: number): void {
    this._dimension = value;
    this._inner?.setDimension(value);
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
    this._position = new Vector3D(xPos, yPos, zPos);
    this._inner?.setCoords(xPos, yPos, zPos, xAxis, yAxis, zAxis, clearArea);
  }

  public get model(): number {
    return this._model;
  }

  public get heading(): number {
    return this.rotation.z;
  }

  public setHeading(heading: number): void {
    this._rotation = new Vector3D(this._rotation.x, this._rotation.y, heading);
    this._inner?.setHeading(heading);
  }

  public setModel(value: string): void {
    const model = toModelHash(value);
    if (model === this._model) return;
    this._model = model;
    const inner = this._inner;
    if (!inner) return;
    // The platform swaps the game entity under the same wrapper; older builds keep the model, so respawn.
    inner.setModel(model);
    if (inner.model >>> 0 === model) {
      if (this._attachment) this._applyAttachment(inner, this._attachment);
      return;
    }
    this.despawn();
    this.spawn();
  }

  public get rotation(): Vector3D {
    if (this._inner?.handle) {
      const { x, y, z } = this._inner.rotation;
      return new Vector3D(x, y, z);
    }
    return new Vector3D(this._rotation.x, this._rotation.y, this._rotation.z);
  }

  public get forwardVector(): Vector3D {
    const { x, z } = this.rotation;
    const pitch = (x * Math.PI) / 180;
    const yaw = (z * Math.PI) / 180;
    return new Vector3D(-Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch));
  }

  public setRotation(value: IVector3D): void {
    this._rotation = new Vector3D(value.x, value.y, value.z);
    this._inner?.setRotation(value);
  }

  public freezePosition(freeze: boolean): void {
    this._frozen = freeze;
    this._inner?.freezePosition(freeze);
  }

  public setCollision(collision: boolean, keepPhysics: boolean): void {
    this._collision = { collision, keepPhysics };
    this._inner?.setCollision(collision, keepPhysics);
  }

  public setInvincible(invincible: boolean): void {
    this._invincible = invincible;
    this._inner?.setInvincible(invincible);
  }

  public setVisible(visible: boolean): void {
    this._visible = visible;
    this._inner?.setVisible(visible);
  }

  public setAlpha(alpha: number): void {
    this._alpha = alpha;
    this._inner?.setAlpha(alpha);
  }

  public get alpha(): number {
    return this._inner?.handle ? this._inner.alpha : this._alpha;
  }

  public resetAlpha(): void {
    this._alpha = 255;
    this._inner?.resetAlpha();
  }

  public getOffsetFromInWorldCoords(offsetX: number, offsetY: number, offsetZ: number): IVector3D {
    if (this._inner?.handle) {
      const { x, y, z } = this._inner.getOffsetFromInWorldCoords(offsetX, offsetY, offsetZ);
      return new Vector3D(x, y, z);
    }
    const yaw = (this._rotation.z * Math.PI) / 180;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    return new Vector3D(
      this._position.x + offsetX * cos - offsetY * sin,
      this._position.y + offsetX * sin + offsetY * cos,
      this._position.z + offsetZ,
    );
  }

  public getBoneIndexByName(boneName: string): number {
    return this._inner?.handle ? this._inner.getBoneIndexByName(boneName) : -1;
  }

  public getWorldPositionOfBone(boneIndex: number): IVector3D {
    if (!this._inner?.handle) return this.position;
    const { x, y, z } = this._inner.getWorldPositionOfBone(boneIndex);
    return new Vector3D(x, y, z);
  }

  // Client-created objects carry no server data.
  public getVariable(): unknown | null {
    return null;
  }

  public getSyncedMeta(): unknown | undefined {
    return undefined;
  }

  public hasSyncedMeta(): boolean {
    return false;
  }

  public getSyncedMetaKeys(): readonly string[] {
    return [];
  }

  public attachTo(...args: Parameters<IObject["attachTo"]>): void {
    this._attachment = { kind: "handle", args };
    // Attached objects are kept spawned by the streamer; spawn now so the call takes effect at once.
    if (!this._inner) this.spawn();
    else this._applyAttachment(this._inner, this._attachment);
  }

  public isAttachedTo(entity: number): boolean {
    return this._inner?.handle ? this._inner.isAttachedTo(entity) : false;
  }

  public whenReady(timeoutMs?: number): Promise<boolean> {
    return waitForEntityHandle(this, timeoutMs);
  }

  public attachToEntity(...args: Parameters<IObject["attachToEntity"]>): void {
    this._attachment = { kind: "entity", args };
    if (!this._inner) this.spawn();
    else this._applyAttachment(this._inner, this._attachment);
  }

  public detach(useDetachVelocity: boolean, collision: boolean): void {
    this._attachment = null;
    const inner = this._inner;
    if (!inner) return;
    inner.detach(useDetachVelocity, collision);
    if (inner.handle) this._captureTransform(inner);
  }

  public getSpeed(): number {
    return this._inner?.handle ? this._inner.getSpeed() : 0;
  }

  public isPlayingAnim(dictionary: string, name: string, taskFlag: number): boolean {
    return this._inner?.handle ? this._inner.isPlayingAnim(dictionary, name, taskFlag) : false;
  }

  private _captureTransform(inner: VimpObject): void {
    const position = inner.position;
    const rotation = inner.rotation;
    this._position = new Vector3D(position.x, position.y, position.z);
    this._rotation = new Vector3D(rotation.x, rotation.y, rotation.z);
  }

  private _applyAttachment(inner: VimpObject, attachment: Attachment): void {
    if (attachment.kind === "handle") {
      inner.attachTo(...attachment.args);
      return;
    }
    const [target, ...rest] = attachment.args;
    inner.attachToEntity(target as IBaseObject & { handle: number }, ...rest);
  }
}
