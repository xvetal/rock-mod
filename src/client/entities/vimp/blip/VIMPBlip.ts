/* eslint-disable @typescript-eslint/no-unused-vars */
import { type Blip as VimpBlip } from "@vimp-mp/types/client";
import { BaseObjectType, type IBlipColor, type IBlipSprite } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBlip } from "../../common/blip/IBlip";

const notImplemented = (memberName: string): never => {
  throw new Error(`VIMPBlip.${memberName}: not implemented`);
};

// The runtime setters are available ahead of the version in the dependency lockfile.
type LocalBlip = VimpBlip & {
  setPosition(position: IVector3D): boolean;
  setSprite(value: number): boolean;
  setColor(value: number): boolean;
  setAlpha(value: number): boolean;
  setRotation(value: number): boolean;
  setShowHeadingIndicator(value: boolean): boolean;
};

const styleSetters = { sprite: "setSprite", color: "setColor", alpha: "setAlpha", rotation: "setRotation" } as const;
type Style = keyof typeof styleSetters;

export class VIMPBlip implements IBlip {
  private _destroyed = false;

  private readonly _style: Partial<Record<Style, { base: number; value: number }>> = {};

  private _moved: { base: VimpBlip["position"]; position: Vector3D } | null = null;

  private _headingIndicator: boolean | null = null;

  private _route: { enabled: boolean; colour: number | undefined } | null = null;

  private _routeHandle = 0;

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
    const pos = this._remotePosition() ?? this._vimpBlip.position;
    return new Vector3D(pos.x, pos.y, pos.z);
  }

  public get dimension(): number {
    return this._vimpBlip.dimension;
  }

  public setPosition(value: IVector3D): void {
    if (!this.isExists) return;
    if (this.remoteId === null) {
      this._setLocal((blip) => blip.setPosition(value));
      return;
    }
    const position = new Vector3D(value.x, value.y, value.z);
    this._moved = { base: this._vimpBlip.position, position };
    if (this.handle) vimp.natives.hud.setBlipCoords(this.handle, position.x, position.y, position.z);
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
    return (this._remoteStyle("sprite") ?? this._vimpBlip.sprite) as IBlipSprite;
  }

  public get color(): number {
    return this._remoteStyle("color") ?? this._vimpBlip.color;
  }

  public get alpha(): number {
    return this._remoteStyle("alpha") ?? this._vimpBlip.alpha;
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
    return this._remoteStyle("rotation") ?? this._vimpBlip.rotation;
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
    this._setStyle("sprite", value);
  }

  public setColor(value: IBlipColor): void {
    this._setStyle("color", value);
  }

  public setAlpha(value: number): void {
    if (Number.isFinite(value)) this._setStyle("alpha", Math.max(0, Math.min(255, Math.trunc(value))));
  }

  public setShowHeadingIndicator(value: boolean): void {
    if (!this.isExists) return;
    if (this.remoteId === null) {
      this._setLocal((blip) => blip.setShowHeadingIndicator(value));
      return;
    }
    this._headingIndicator = value;
    if (this.handle) vimp.natives.hud.showHeadingIndicatorOnBlip(this.handle, value);
  }

  public setRotation(value: number): void {
    if (Number.isFinite(value)) this._setStyle("rotation", Math.round(value));
  }

  public setRoute(enabled: boolean, colour?: number): void {
    if (!this.isExists) return;
    this._route = { enabled, colour };
    if (this.handle) this._applyRoute(this.handle);
  }

  // A local update can replace the handle. Changing the sprite also resets GPS on the same handle.
  private _setLocal(apply: (blip: LocalBlip) => boolean, resetsRoute = false): void {
    if (!apply(this._vimpBlip as LocalBlip) || !this._route?.enabled) return;
    const handle = this.handle;
    if (handle && (resetsRoute || handle !== this._routeHandle)) this._applyRoute(handle);
  }

  // Route colour only applies once the route is on
  private _applyRoute(handle: number): void {
    const route = this._route;
    if (!route) return;
    vimp.natives.hud.setBlipRoute(handle, route.enabled);
    if (route.enabled && route.colour !== undefined) vimp.natives.hud.setBlipRouteColour(handle, route.colour);
    this._routeHandle = handle;
  }

  private _setStyle(key: Style, value: number): void {
    if (!this.isExists) return;
    if (this.remoteId === null) {
      this._setLocal((blip) => blip[styleSetters[key]](value), key === "sprite");
      return;
    }
    this._style[key] = { base: this._vimpBlip[key], value };
    if (this.handle) this._drawStyle(this.handle, key, value);
  }

  private _remoteStyle(key: Style): number | undefined {
    const saved = this._style[key];
    if (saved && saved.base !== this._vimpBlip[key]) {
      delete this._style[key];
      return undefined;
    }
    return saved?.value;
  }

  private _remotePosition(): Vector3D | undefined {
    if (!this._moved) return undefined;
    const { base } = this._moved;
    const { x, y, z } = this._vimpBlip.position;
    if (base.x === x && base.y === y && base.z === z) return this._moved.position;
    this._moved = null;
    return undefined;
  }

  private _drawStyle(handle: number, key: Style, value: number): void {
    const hud = vimp.natives.hud;
    switch (key) {
      case "sprite":
        hud.setBlipSprite(handle, value);
        this._restoreSpriteAppearance(handle);
        break;
      case "color":
        hud.setBlipColour(handle, value);
        break;
      case "alpha":
        hud.setBlipAlpha(handle, value);
        break;
      case "rotation":
        hud.setBlipRotation(handle, value);
        break;
    }
  }

  private _restoreSpriteAppearance(handle: number): void {
    const hud = vimp.natives.hud;
    hud.setBlipColour(handle, this.color);
    hud.setBlipAlpha(handle, this.alpha);
    hud.setBlipScale(handle, this.scale);
    hud.setBlipAsShortRange(handle, this.shortRange);
    if (this._remoteStyle("rotation") !== undefined || this.rotation !== 0) hud.setBlipRotation(handle, this.rotation);
    if (this.name) {
      hud.beginTextCommandSetBlipName("STRING");
      hud.addTextComponentSubstringPlayerName(this.name.replace(/\0/g, " "));
      hud.endTextCommandSetBlipName(handle);
    }
    if (this._headingIndicator !== null) hud.showHeadingIndicatorOnBlip(handle, this._headingIndicator);
    if (this._route?.enabled) this._applyRoute(handle);
  }

  public onServerUpdate(fields: readonly string[]): void {
    for (const field of fields) {
      if (field === "position") this._moved = null;
      if (field === "sprite" || field === "color" || field === "alpha" || field === "rotation")
        delete this._style[field];
    }
    if (fields.includes("sprite") && this.isExists && this.handle) this._restoreSpriteAppearance(this.handle);
  }

  /** Restores client overrides that still match the server state after stream-in. */
  public reapply(): void {
    const handle = this.handle;
    if (!this.isExists || !handle) return;
    if (this.remoteId === null) {
      if (this._route?.enabled) this._applyRoute(handle);
      return;
    }
    const hud = vimp.natives.hud;
    const moved = this._remotePosition();
    if (moved) hud.setBlipCoords(handle, moved.x, moved.y, moved.z);
    const sprite = this._remoteStyle("sprite");
    if (sprite !== undefined) {
      this._drawStyle(handle, "sprite", sprite);
      return;
    }
    for (const key of ["color", "alpha", "rotation"] as const) {
      const value = this._remoteStyle(key);
      if (value !== undefined) this._drawStyle(handle, key, value);
    }
    if (this._headingIndicator !== null) hud.showHeadingIndicatorOnBlip(handle, this._headingIndicator);
    if (this._route?.enabled) this._applyRoute(handle);
  }
}
