import { type IWorldObject } from "../../common/worldObject/IWorldObject";
import { type IRageBaseObjectOptions, RageBaseObject } from "../baseObject/RageBaseObject";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { RAGE_DIMENSION_META } from "../../../../shared/internal/rageDimensionMeta";
import { type IRageDimensionHolder, rageDimensions } from "./RageDimensions";

export interface IRageWorldObjectOptions<T extends EntityMp> extends IRageBaseObjectOptions<T> {
  position?: IVector3D;
}

export abstract class RageWorldObject<T extends EntityMp>
  extends RageBaseObject<T>
  implements IWorldObject, IRageDimensionHolder
{
  private _position?: IVector3D;

  private _publishedDimension: number | null = null;

  /** Requested dimension of a ped parked for lack of a byte slot. */
  private _parkedDimension: number | null = null;

  public get position(): Vector3D {
    const { x, y, z } = this.mpEntity.position ?? this._position;

    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    if (this._parkedDimension !== null) return this._parkedDimension;
    return rageDimensions.toLogical(this.mpEntity.dimension);
  }

  protected constructor(options: IRageWorldObjectOptions<T>) {
    super(options);
    if (options.position) this._position = options.position;
  }

  public setPosition(value: Vector3D): void {
    if (this._position) this._position = value;
    this.mpEntity.position = new mp.Vector3(value);
  }

  public setDimension(value: number): void {
    const physical = rageDimensions.toPhysical(value, this._isEngineType("ped"));
    this.mpEntity.dimension = physical;
    this._trackParking(physical, value);
    this.publishDimension();
  }

  public relocateDimension(physical: number): void {
    this.mpEntity.dimension = physical;
    if (physical !== RAGE_DIMENSION_META.parked) this._trackParking(physical, physical);
    this.publishDimension();
  }

  /** Called after creation with the requested dimension, in case the ped was created parked. */
  public keepRequestedDimension(requested: number): void {
    this._trackParking(this.mpEntity.dimension, requested);
    this.publishDimension();
  }

  private _trackParking(physical: number, requested: number): void {
    const parked = RAGE_DIMENSION_META.parked;
    if (physical === parked && requested !== parked) {
      this._parkedDimension = requested;
      rageDimensions.park(this);
      return;
    }
    if (this._parkedDimension === null) return;
    this._parkedDimension = null;
    rageDimensions.unpark(this);
  }

  /** Clients of a player in a mapped dimension need the requested number for their own entities. */
  public publishDimension(): void {
    if (!this._isEngineType("player")) return;
    const logical = this.dimension;
    const published = logical === this.mpEntity.dimension ? null : logical;
    if (published === this._publishedDimension) return;
    this._publishedDimension = published;
    this.mpEntity.setVariable(RAGE_DIMENSION_META.logicalKey, published);
  }

  private _isEngineType(type: "ped" | "player"): boolean {
    return (this.mpEntity.type as string) === type;
  }
}
