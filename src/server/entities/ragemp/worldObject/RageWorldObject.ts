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

  public get position(): Vector3D {
    const { x, y, z } = this.mpEntity.position ?? this._position;

    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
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
    this.relocateDimension(rageDimensions.toPhysical(value, this._isEngineType("ped")));
  }

  public relocateDimension(physical: number): void {
    this.mpEntity.dimension = physical;
    this.publishDimension();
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
