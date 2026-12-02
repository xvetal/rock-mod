import { type IRageWorldObjectOptions, RageWorldObject } from "../worldObject/RageWorldObject";
import { type IBlip } from "../../common/blip/IBlip";
import { type IBlipColor, type IBlipSprite } from "@shared/entities";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils/math/Vectors";

export interface IRageBlipOptions extends IRageWorldObjectOptions<EntityMp> {
  global: boolean;
  name: string;
}

export class RageBlip extends RageWorldObject<EntityMp> implements IBlip {
  private readonly _global: boolean;

  private _name: string;

  private get _blipEntity(): BlipMp {
    return this.mpEntity as unknown as BlipMp;
  }

  // The pool position of a blip stays at zero on RageMP; the game coords are the real ones.
  public override get position(): Vector3D {
    const { x, y, z } = this._blipEntity.getCoords();
    return new Vector3D(x, y, z);
  }

  public get sprite(): IBlipSprite {
    return this._blipEntity.getSprite();
  }

  public get name(): string {
    return this._name;
  }

  public get color(): IBlipColor {
    return this._blipEntity.getColour();
  }

  public get alpha(): number {
    return this.mpEntity.alpha;
  }

  public get global(): boolean {
    return this._global;
  }

  public get shortRange(): boolean {
    return this._blipEntity.isShortRange();
  }

  public constructor(options: IRageBlipOptions) {
    super(options);
    this._global = options.global;
    this._name = options.name;
  }

  public override setPosition(value: IVector3D): void {
    this._blipEntity.setCoords(new mp.Vector3(value.x, value.y, value.z));
  }

  public override setCoords(xPos: number, yPos: number, zPos: number): void {
    this.setPosition(new Vector3D(xPos, yPos, zPos));
  }

  public setName(value: string): void {
    this._name = value;
    mp.game.hud.beginTextCommandSetBlipName("STRING");
    mp.game.hud.addTextComponentSubstringPlayerName(value);
    mp.game.hud.endTextCommandSetBlipName(this.handle);
  }

  public setSprite(value: IBlipSprite): void {
    this._blipEntity.setSprite(value);
  }

  public setColor(value: IBlipColor): void {
    this._blipEntity.setColour(value);
  }

  public setAlpha(value: number): void {
    this.mpEntity.alpha = value;
  }

  public setShowHeadingIndicator(value: boolean): void {
    this._blipEntity.setShowHeadingIndicator(value);
  }

  public setRotation(value: number): void {
    this._blipEntity.setRotation(value);
  }

  public setRoute(enabled: boolean, colour?: number): void {
    this._blipEntity.setRoute(enabled);
    // Route colour only applies once the route is on
    if (enabled && colour !== undefined) this._blipEntity.setRouteColour(colour);
  }
}
