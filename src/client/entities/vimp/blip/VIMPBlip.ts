/* eslint-disable @typescript-eslint/no-unused-vars */
import { type Blip as VimpBlip } from "@vimp-mp/types/client";
import { BaseObjectType, type IBlipColor, type IBlipSprite } from "@shared/entities";
import { type IVector3D, Vector3D } from "@shared/common/utils";
import { type IBlip } from "../../common/blip/IBlip";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { vimpLocalDimension } from "../dimension/VIMPLocalDimension";

const notImplemented = (memberName: string): never => {
  throw new Error(`VIMPBlip.${memberName}: not implemented`);
};

interface IRemoteStyle {
  sprite: number;
  color: number;
  alpha: number;
  rotation: number;
  name: string;
}

type StyleKey = keyof IRemoteStyle;

const STYLE_KEYS: readonly StyleKey[] = ["sprite", "color", "alpha", "rotation", "name"];

// Local blips use VIMP setters, which keep values across handle recreation. Remote blips reject them, so local
// overrides of a remote blip go through natives and are re-applied when it streams in.
export class VIMPBlip implements IBlip {
  private _destroyed = false;

  /** Local overrides of a remote blip with the server value they replaced; a newer server value wins. */
  private readonly _overrides: { [K in StyleKey]?: { base: IRemoteStyle[K]; value: IRemoteStyle[K] } } = {};

  private _position: Vector3D | null = null;

  /** VIMP position at the moment of the last setPosition: when VIMP moves the blip itself, its value wins again. */
  private _positionBase: IVector3D | null = null;

  private _headingIndicator: boolean | null = null;

  private _route: { enabled: boolean; colour: number | undefined } | null = null;

  /** Map handle the route was last applied to; a recreated local blip loses its route. */
  private _routeHandle = 0;

  // A local blip outside the player's dimension is hidden by alpha 0, which VIMP keeps across handle
  // recreation; the requested alpha is kept here and the route is switched off meanwhile.
  private _dimensionHidden = false;

  private _dimensionAlpha = 255;

  public constructor(
    private readonly _vimpBlip: VimpBlip,
    private readonly _onDestroy: (blip: VIMPBlip) => void = () => {},
  ) {
    // Server blips are filtered by the server streamer; only client-created ones follow the local dimension.
    if (!_vimpBlip.isRemote) vimpLocalDimension.add(this);
  }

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
    if (this._vimpBlip.isRemote) {
      reportUnsupportedOnce(
        `destroy:blip:${this.remoteId}`,
        `VIMPBlip.destroy(): blip ${this.remoteId} is server-owned and stays in the world; destroy it on the server.`,
      );
      return;
    }
    this._destroyed = true;
    vimpLocalDimension.delete(this);
    this._vimpBlip.destroy();
    this._onDestroy(this);
  }

  public get position(): Vector3D {
    const moved = this._movedPosition();
    if (moved) return moved;
    const { x, y, z } = this._vimpBlip.position;
    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._vimpBlip.dimension;
  }

  public setPosition(value: IVector3D): void {
    const position = { x: value.x, y: value.y, z: value.z };
    if (this._isLocal) {
      this._setLocal("setPosition", (blip) => blip.setPosition(position));
      return;
    }
    if (!this.isExists) return;
    const { x, y, z } = this._vimpBlip.position;
    this._positionBase = new Vector3D(x, y, z);
    this._position = new Vector3D(value.x, value.y, value.z);
    this._withHandle((handle) => vimp.natives.hud.setBlipCoords(handle, value.x, value.y, value.z));
  }

  // VIMP keeps the dimension of a local blip as metadata only; a remote blip's dimension belongs to the server.
  public setDimension(value: number): void {
    if (!this._isLocal) notImplemented("setDimension");
    this._setLocal("setDimension", (blip) => blip.setDimension(value));
    vimpLocalDimension.refresh(this);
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
    return this._override("name") ?? this._vimpBlip.name;
  }

  public get sprite(): IBlipSprite {
    return (this._override("sprite") ?? this._vimpBlip.sprite) as IBlipSprite;
  }

  public get color(): number {
    return this._override("color") ?? this._vimpBlip.color;
  }

  public get alpha(): number {
    if (this._dimensionHidden) return this._dimensionAlpha;
    return this._override("alpha") ?? this._vimpBlip.alpha;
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
    return this._override("rotation") ?? this._vimpBlip.rotation;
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
    const sprite = value as number;
    if (this._isLocal) {
      // A sprite change resets the blip look in GTA, so the route is applied again as well.
      this._setLocal("setSprite", (blip) => blip.setSprite(sprite), true);
      return;
    }
    this._setOverride("sprite", sprite);
  }

  public setColor(value: IBlipColor): void {
    const color = value as number;
    if (this._isLocal) {
      this._setLocal("setColor", (blip) => blip.setColor(color));
      return;
    }
    this._setOverride("color", color);
  }

  public setAlpha(value: number): void {
    if (this._isLocal) {
      if (this._dimensionHidden) {
        this._dimensionAlpha = value;
        return;
      }
      this._setLocal("setAlpha", (blip) => blip.setAlpha(value));
      return;
    }
    if (!Number.isFinite(value)) {
      console.warn(`[VIMPBlip] setAlpha ignored a non-finite value for blip ${this.id}`);
      return;
    }
    this._setOverride("alpha", Math.max(0, Math.min(255, Math.trunc(value))));
  }

  public setName(value: string): void {
    if (this._isLocal) {
      // An empty name recreates the map handle, so the route may need applying again.
      this._setLocal("setName", (blip) => blip.setName(value));
      return;
    }
    this._setOverride("name", value);
  }

  public setShowHeadingIndicator(value: boolean): void {
    if (this._isLocal) {
      this._setLocal("setShowHeadingIndicator", (blip) => blip.setShowHeadingIndicator(value));
      return;
    }
    if (!this.isExists) return;
    this._headingIndicator = value;
    this._withHandle((handle) => vimp.natives.hud.showHeadingIndicatorOnBlip(handle, value));
  }

  public setRotation(value: number): void {
    const rotation = Math.round(value);
    if (this._isLocal) {
      this._setLocal("setRotation", (blip) => blip.setRotation(rotation));
      return;
    }
    if (!Number.isFinite(rotation)) {
      console.warn(`[VIMPBlip] setRotation ignored a non-finite value for blip ${this.id}`);
      return;
    }
    this._setOverride("rotation", rotation);
  }

  // VIMP has no route setter: the route is set by native and applied again whenever the map handle changes.
  public setRoute(enabled: boolean, colour?: number): void {
    this._route = { enabled, colour };
    this._withHandle((handle) => this._applyRoute(handle));
  }

  /** Hides or shows a client-created blip when the local player changes dimension. */
  public applyDimensionVisibility(seen: boolean): void {
    if (seen === !this._dimensionHidden || !this.isExists) return;
    if (!seen) this._dimensionAlpha = this._vimpBlip.alpha;
    this._dimensionHidden = !seen;
    this._setLocal("setAlpha", (blip) => blip.setAlpha(seen ? this._dimensionAlpha : 0));
    if (this._route) this._withHandle((handle) => this._applyRoute(handle));
  }

  /** A server change of a field cancels the local override of it, even when the value repeats. */
  public onServerUpdate(fields: readonly string[]): void {
    for (const field of fields) {
      if (field === "position") {
        this._position = null;
        this._positionBase = null;
      } else if ((STYLE_KEYS as readonly string[]).includes(field)) {
        delete this._overrides[field as StyleKey];
      }
    }
    // GTA resets the blip look on a sprite change, so the remaining overrides are drawn again.
    if (fields.includes("sprite")) this._withHandle((handle) => this._restoreAppearance(handle));
  }

  /** Re-applies overrides that still match the server state, and the route; called when the blip streams in. */
  public reapply(): void {
    this._withHandle((handle) => {
      if (this._isLocal) {
        if (this._route?.enabled) this._applyRoute(handle);
        return;
      }
      const moved = this._movedPosition();
      if (moved) vimp.natives.hud.setBlipCoords(handle, moved.x, moved.y, moved.z);
      const sprite = this._override("sprite");
      if (sprite !== undefined) {
        this._drawOverride(handle, "sprite", sprite);
        return;
      }
      for (const key of ["color", "alpha", "rotation", "name"] as const) {
        const value = this._override(key);
        if (value !== undefined) this._drawOverride(handle, key, value);
      }
      if (this._headingIndicator !== null) vimp.natives.hud.showHeadingIndicatorOnBlip(handle, this._headingIndicator);
      if (this._route?.enabled) this._applyRoute(handle);
    });
  }

  private get _isLocal(): boolean {
    return !this._vimpBlip.isRemote;
  }

  // A failed setter keeps the previous state in VIMP; the route follows a new handle or a sprite reset.
  private _setLocal(member: string, apply: (blip: VimpBlip) => boolean, resetsRoute = false): void {
    if (!this.isExists) return;
    if (!apply(this._vimpBlip)) {
      console.warn(`[VIMPBlip] ${member} failed for local blip ${this.id}`);
      return;
    }
    const handle = this._vimpBlip.handle;
    if (handle && this._route?.enabled && (resetsRoute || handle !== this._routeHandle)) this._applyRoute(handle);
  }

  private _override<K extends StyleKey>(key: K): IRemoteStyle[K] | undefined {
    const saved = this._overrides[key];
    if (!saved) return undefined;
    if (saved.base !== this._vimpBlip[key]) {
      delete this._overrides[key];
      return undefined;
    }
    return saved.value as IRemoteStyle[K];
  }

  private _setOverride<K extends StyleKey>(key: K, value: IRemoteStyle[K]): void {
    if (!this.isExists) return;
    const base = this._vimpBlip[key] as unknown as IRemoteStyle[K];
    (this._overrides as Record<K, { base: IRemoteStyle[K]; value: IRemoteStyle[K] }>)[key] = { base, value };
    this._withHandle((handle) => this._drawOverride(handle, key, value));
  }

  private _movedPosition(): Vector3D | null {
    const base = this._positionBase;
    if (!this._position || !base) return null;
    const { x, y, z } = this._vimpBlip.position;
    if (base.x === x && base.y === y && base.z === z) return this._position;
    this._position = null;
    this._positionBase = null;
    return null;
  }

  private _drawOverride<K extends StyleKey>(handle: number, key: K, value: IRemoteStyle[K]): void {
    const hud = vimp.natives.hud;
    switch (key) {
      case "sprite":
        hud.setBlipSprite(handle, value as number);
        this._restoreAppearance(handle);
        break;
      case "color":
        hud.setBlipColour(handle, value as number);
        break;
      case "alpha":
        hud.setBlipAlpha(handle, value as number);
        break;
      case "rotation":
        hud.setBlipRotation(handle, value as number);
        break;
      case "name":
        this._applyName(handle, value as string);
        break;
    }
  }

  /** Draws the server look with the client overrides on top after GTA reset it with a sprite change. */
  private _restoreAppearance(handle: number): void {
    const hud = vimp.natives.hud;
    hud.setBlipColour(handle, this.color);
    hud.setBlipAlpha(handle, this.alpha);
    hud.setBlipScale(handle, this.scale);
    hud.setBlipAsShortRange(handle, this.shortRange);
    if (this._override("rotation") !== undefined || this.rotation !== 0) {
      hud.setBlipRotation(handle, Math.round(this.rotation));
    }
    if (this.name) this._applyName(handle, this.name);
    if (this._headingIndicator !== null) hud.showHeadingIndicatorOnBlip(handle, this._headingIndicator);
    if (this._route?.enabled) this._applyRoute(handle);
  }

  private _applyName(handle: number, name: string): void {
    const hud = vimp.natives.hud;
    hud.beginTextCommandSetBlipName("STRING");
    hud.addTextComponentSubstringPlayerName(name.replace(/\0/g, " "));
    hud.endTextCommandSetBlipName(handle);
  }

  // Route colour only applies once the route is on
  private _applyRoute(handle: number): void {
    const route = this._route;
    if (!route) return;
    const enabled = route.enabled && !this._dimensionHidden;
    vimp.natives.hud.setBlipRoute(handle, enabled);
    if (enabled && route.colour !== undefined) vimp.natives.hud.setBlipRouteColour(handle, route.colour);
    this._routeHandle = handle;
  }

  // Метка ещё не на карте (handle 0) или уже уничтожена — менять нечего
  private _withHandle(apply: (handle: number) => void): void {
    if (!this.isExists) return;
    const handle = this._vimpBlip.handle;
    if (handle) apply(handle);
  }
}
