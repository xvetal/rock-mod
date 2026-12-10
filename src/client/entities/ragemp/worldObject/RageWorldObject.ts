import { type IWorldObject } from "../../common/worldObject/IWorldObject";
import { type IRageBaseObjectOptions, RageBaseObject } from "../baseObject/RageBaseObject";
import { Vector3D } from "../../../../shared/common/utils/math/Vectors";
import { type IRageLocalDimensionHolder, rageClientDimensions } from "./RageDimensions";

export interface IRageWorldObjectOptions<T extends EntityMp> extends IRageBaseObjectOptions<T> {}

export abstract class RageWorldObject<T extends EntityMp>
  extends RageBaseObject<T>
  implements IWorldObject, IRageLocalDimensionHolder
{
  private _logicalDimension: number | null = null;

  private _dimensionReadOnly = false;

  public get position(): Vector3D {
    const { x, y, z } = this.mpEntity.position;

    return new Vector3D(x, y, z);
  }

  public get dimension(): number {
    return this._logicalDimension ?? rageClientDimensions.toLogical(this.mpEntity.dimension);
  }

  protected constructor(options: IRageWorldObjectOptions<T>) {
    super(options);
  }

  public setPosition(value: Vector3D): void {
    this.mpEntity.position = new mp.Vector3(value);
  }

  public setDimension(value: number): void {
    if ((this.mpEntity as unknown) === mp.players.local) {
      mp.players.local.dimension = value;
      return;
    }
    this._logicalDimension = value;
    this.reapplyDimension();
    rageClientDimensions.track(this);
  }

  /** Remembers the dimension requested for an entity created here; the engine one is already set. */
  public adoptDimension(value: number): void {
    this._logicalDimension = value;
    rageClientDimensions.track(this);
  }

  public reapplyDimension(): void {
    if (this._logicalDimension === null || this._dimensionReadOnly) return;
    const physical =
      (this.mpEntity.type as string) === "ped"
        ? rageClientDimensions.toPhysicalForPed(this._logicalDimension)
        : rageClientDimensions.toPhysical(this._logicalDimension);
    try {
      this.mpEntity.dimension = physical;
    } catch (error) {
      // RAGE keeps the dimension of server-streamed entities read-only; the server owns it.
      if (!(error instanceof TypeError)) throw error;
      this._dimensionReadOnly = true;
    }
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
    this.mpEntity.setCoords(xPos, yPos, zPos, xAxis, yAxis, zAxis, clearArea);
  }
}
