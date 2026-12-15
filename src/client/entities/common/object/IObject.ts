import { type IEntity, type IEntityOptions } from "../entity";

export interface IObjectOptions extends IEntityOptions {}

export interface IObject extends IEntity {
  attachTo(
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
  ): void;
  isAttachedTo(entity: number): boolean;
  /** Resolves `true` once the object has a game handle (created or streamed in), `false` after `timeoutMs`. */
  whenReady(timeoutMs?: number): Promise<boolean>;
}
