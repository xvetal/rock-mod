import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IObject } from "@RockMod/client/entities";
import { Vector3D } from "../../../../shared/common/utils/math/Vectors";

export interface IRageObjectOptions extends IRageEntityOptions<ObjectMp> {}

export class RageObject extends RageEntity<ObjectMp> implements IObject {
  public constructor(options: IRageObjectOptions) {
    super(options);
  }

  // The synced position of an attached object stays where it was attached; read the game while streamed.
  public override get position(): Vector3D {
    if (!(typeof this.handle === "number" && this.handle > 0)) {
      return super.position;
    }

    const { x, y, z } = this.mpEntity.getCoords(true);
    return new Vector3D(x, y, z);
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
    this.mpEntity.attachTo(
      entity,
      boneIndex,
      xPos,
      yPos,
      zPos,
      xRot,
      yRot,
      zRot,
      false,
      useSoftPinning,
      collision,
      isPed,
      vertexIndex,
      fixedRot,
    );
  }

  public isAttachedTo(entity: number): boolean {
    return this.mpEntity.isAttachedTo(entity);
  }
}
