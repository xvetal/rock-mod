/* eslint-disable @typescript-eslint/no-unused-vars */
import { type Blip as VimpBlip } from "@vimp-mp/types/client";
import { BaseObjectType, type IBlipColor, type IBlipSprite } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBlip } from "../../common/blip/IBlip";

const notImplemented = (memberName: string): never => {
  throw new Error(`VIMPBlip.${memberName}: not implemented`);
};

// Свойства метки VIMP только для чтения: внешний вид меняем нативами по handle и помним заданное для геттеров
export class VIMPBlip implements IBlip {
  private _destroyed = false;

  private _sprite: number | null = null;

  private _color: number | null = null;

  private _alpha: number | null = null;

  private _rotation: number | null = null;

  private _position: Vector3D | null = null;

  /** VIMP position at the moment of the last setPosition: when VIMP moves the blip itself, its value wins again. */
  private _positionBase: IVector3D | null = null;

  private _headingIndicator: boolean | null = null;

  private _route: { enabled: boolean; colour: number | undefined } | null = null;

  public constructor(
    private readonly _vimpBlip: VimpBlip,
    private readonly _onDestroy: (blip: VIMPBlip) => void = () => {},
  ) {}

  public get id(): number {
    return this._vimpBlip.id;
  }

  public get remoteId(): number | null {
    return this._vimpBlip.remoteId;
  }

  public get type(): BaseObjectType {
    return BaseObjectType.Blip;
  }

  public get isExists(): boolean {
    return !this._destroyed && this._vimpBlip.isExists;
  }

  public get handle(): number {
    return this._vimpBlip.handle;
  }

  public destroy(): void {
    if (this._destroyed) return;
    this._destroyed = true;
    this._vimpBlip.destroy();
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    const { x, y, z } = this._vimpBlip.position;
    const base = this._positionBase;
    if (this._position && base && base.x === x && base.y === y && base.z === z) return this._position;
    this._position = null;
    this._positionBase = null;
    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._vimpBlip.dimension;
  }

  public setPosition(value: IVector3D): void {
    const { x, y, z } = this._vimpBlip.position;
    this._positionBase = new Vector3D(x, y, z);
    this._position = new Vector3D(value.x, value.y, value.z);
    this._withHandle((handle) => vimp.natives.hud.setBlipCoords(handle, value.x, value.y, value.z));
  }

  public setDimension(_value: number): void {
    notImplemented("setDimension");
  }

  public setCoords(
    xPos: number,
    yPos: number,
    zPos: number,
    _xAxis: boolean,
    _yAxis: boolean,
    _zAxis: boolean,
    _clearArea: boolean,
  ): void {
    this.setPosition(new Vector3D(xPos, yPos, zPos));
  }

  public get name(): string {
    return this._vimpBlip.name;
  }

  public get sprite(): IBlipSprite {
    return (this._sprite ?? this._vimpBlip.sprite) as IBlipSprite;
  }

  public get color(): number {
    return this._color ?? this._vimpBlip.color;
  }

  public get alpha(): number {
    return this._alpha ?? this._vimpBlip.alpha;
  }

  public get scale(): number {
    return this._vimpBlip.scale;
  }

  public get drawDistance(): number {
    return this._vimpBlip.drawDistance;
  }

  public get global(): boolean {
    return this._vimpBlip.global;
  }

  public get shortRange(): boolean {
    return this._vimpBlip.shortRange;
  }

  public get rotation(): number {
    return this._rotation ?? this._vimpBlip.rotation;
  }

  public getVariable(name: string): unknown | null {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return null;
    }

    const value = vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Blip, remoteId, name);
    return value === undefined ? null : value;
  }

  public getSyncedMeta(key: string): unknown | undefined {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return undefined;
    }

    return vimp.entities.getStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Blip, remoteId, key);
  }

  public hasSyncedMeta(key: string): boolean {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return false;
    }

    return vimp.entities.hasStreamSyncedMeta(vimp.entities.ENTITY_TYPE.Blip, remoteId, key);
  }

  public getSyncedMetaKeys(): readonly string[] {
    const remoteId = this.remoteId;
    if (remoteId === null) {
      return [];
    }

    return vimp.entities.getStreamSyncedMetaKeys(vimp.entities.ENTITY_TYPE.Blip, remoteId);
  }

  public setSprite(value: IBlipSprite): void {
    this._sprite = value as number;
    this._withHandle((handle) => vimp.natives.hud.setBlipSprite(handle, value as number));
  }

  public setColor(value: IBlipColor): void {
    this._color = value as number;
    this._withHandle((handle) => vimp.natives.hud.setBlipColour(handle, value as number));
  }

  public setAlpha(value: number): void {
    this._alpha = value;
    this._withHandle((handle) => vimp.natives.hud.setBlipAlpha(handle, value));
  }

  public setShowHeadingIndicator(value: boolean): void {
    this._headingIndicator = value;
    this._withHandle((handle) => vimp.natives.hud.showHeadingIndicatorOnBlip(handle, value));
  }

  public setRotation(value: number): void {
    this._rotation = value;
    this._withHandle((handle) => vimp.natives.hud.setBlipRotation(handle, Math.round(value)));
  }

  public setRoute(enabled: boolean, colour?: number): void {
    this._route = { enabled, colour };
    this._withHandle((handle) => this._applyRoute(handle));
  }

  /** Re-applies what was set while the blip had no map handle; called when the blip streams in. */
  public reapply(): void {
    this._withHandle((handle) => {
      const hud = vimp.natives.hud;
      if (this._position) hud.setBlipCoords(handle, this._position.x, this._position.y, this._position.z);
      if (this._sprite !== null) hud.setBlipSprite(handle, this._sprite);
      if (this._color !== null) hud.setBlipColour(handle, this._color);
      if (this._alpha !== null) hud.setBlipAlpha(handle, this._alpha);
      if (this._rotation !== null) hud.setBlipRotation(handle, Math.round(this._rotation));
      if (this._headingIndicator !== null) hud.showHeadingIndicatorOnBlip(handle, this._headingIndicator);
      if (this._route?.enabled) this._applyRoute(handle);
    });
  }

  // Route colour only applies once the route is on
  private _applyRoute(handle: number): void {
    const route = this._route;
    if (!route) return;
    vimp.natives.hud.setBlipRoute(handle, route.enabled);
    if (route.enabled && route.colour !== undefined) vimp.natives.hud.setBlipRouteColour(handle, route.colour);
  }

  // Метка ещё не на карте (handle 0) или уже уничтожена — менять нечего
  private _withHandle(apply: (handle: number) => void): void {
    if (!this.isExists) return;
    const handle = this._vimpBlip.handle;
    if (handle) apply(handle);
  }
}
