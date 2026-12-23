import { type IWorldObject, type IWorldObjectOptions } from "../worldObject/IWorldObject";
import { type IVector3D } from "../../../../shared/common/utils";

export interface IEntityOptions extends IWorldObjectOptions {}

export interface IEntity extends IWorldObject {
  /** RockSandbox players and peds expose the unsigned native model hash. */
  get model(): number;
  get rotation(): IVector3D;
  /** RockSandbox: queue an exact registered name for a player or ped. This replicates the model, not an outfit. */
  setModel(value: string): void;
  setRotation(value: IVector3D): void;
  getNetData(name: string): unknown;
  setNetData(name: string, value: unknown): void;
}
