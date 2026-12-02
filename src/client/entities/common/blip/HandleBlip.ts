import { type IVector3D } from "@shared/common/utils";
import { type IHandleBlip } from "./IHandleBlip";
import {
  type IAreaBlipCreateOptions,
  type IEntityBlipCreateOptions,
  type IHandleBlipCreateOptions,
  type IRadiusBlipCreateOptions,
} from "./IBlipsManager";

/** Blip natives both platforms expose under the same names. */
export interface IHandleBlipHud {
  addBlipForRadius(x: number, y: number, z: number, radius: number): number;
  addBlipForArea(x: number, y: number, z: number, width: number, height: number): number;
  addBlipForEntity(entity: number): number;
  doesBlipExist(blip: number): boolean;
  removeBlip(blip: number): unknown;
  getBlipInfoIdEntityIndex(blip: number): number;
  setBlipSprite(blip: number, sprite: number): void;
  setBlipColour(blip: number, color: number): void;
  setBlipAlpha(blip: number, alpha: number): void;
  setBlipFlashes(blip: number, toggle: boolean): void;
  setBlipRotation(blip: number, rotation: number): void;
  setBlipAsShortRange(blip: number, toggle: boolean): void;
}

export class HandleBlip implements IHandleBlip {
  private _handle: number;

  public constructor(
    private readonly _hud: IHandleBlipHud,
    handle: number,
    private readonly _entity: number | null = null,
  ) {
    this._handle = handle;
  }

  public get handle(): number {
    return this._handle;
  }

  // GTA drops an entity blip together with its entity and may give the handle to another blip.
  public get isExists(): boolean {
    if (!this._handle || !this._hud.doesBlipExist(this._handle)) return false;
    return this._entity === null || this._hud.getBlipInfoIdEntityIndex(this._handle) === this._entity;
  }

  public setColor(value: number): void {
    if (this.isExists) this._hud.setBlipColour(this._handle, value);
  }

  public setAlpha(value: number): void {
    if (this.isExists) this._hud.setBlipAlpha(this._handle, value);
  }

  public setFlashes(value: boolean): void {
    if (this.isExists) this._hud.setBlipFlashes(this._handle, value);
  }

  // Removes by handle alone, so a wrong entity check can never leave blips behind.
  public destroy(): void {
    if (this._handle && this._hud.doesBlipExist(this._handle)) this._hud.removeBlip(this._handle);
    this._handle = 0;
  }
}

function applyOptions(hud: IHandleBlipHud, handle: number, options: IHandleBlipCreateOptions): void {
  if (options.color !== undefined) hud.setBlipColour(handle, options.color);
  if (options.alpha !== undefined) hud.setBlipAlpha(handle, options.alpha);
  if (options.shortRange !== undefined) hud.setBlipAsShortRange(handle, options.shortRange);
}

function created(handle: number, kind: string, at: IVector3D | number): void {
  if (!handle) throw new Error(`HandleBlip: ${kind} blip was not created (${JSON.stringify(at)})`);
}

export function createRadiusBlip(hud: IHandleBlipHud, options: IRadiusBlipCreateOptions): HandleBlip {
  const { position, radius } = options;
  const handle = hud.addBlipForRadius(position.x, position.y, position.z, radius);
  created(handle, "radius", position);
  applyOptions(hud, handle, options);
  return new HandleBlip(hud, handle);
}

export function createAreaBlip(hud: IHandleBlipHud, options: IAreaBlipCreateOptions): HandleBlip {
  const { position, width, height } = options;
  const handle = hud.addBlipForArea(position.x, position.y, position.z, width, height);
  created(handle, "area", position);
  if (options.rotation !== undefined) hud.setBlipRotation(handle, Math.round(options.rotation));
  applyOptions(hud, handle, options);
  return new HandleBlip(hud, handle);
}

export function createEntityBlip(hud: IHandleBlipHud, options: IEntityBlipCreateOptions): HandleBlip {
  const handle = hud.addBlipForEntity(options.entityHandle);
  created(handle, "entity", options.entityHandle);
  if (options.sprite !== undefined) hud.setBlipSprite(handle, options.sprite);
  applyOptions(hud, handle, options);
  return new HandleBlip(hud, handle, options.entityHandle);
}
