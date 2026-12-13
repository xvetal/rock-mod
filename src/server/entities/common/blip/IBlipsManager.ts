import { type IWorldObjectCreateOptions, type IWorldObjectsManager } from "../worldObject";
import { type IBlip } from "./IBlip";

export interface IBlipCreateOptions extends IWorldObjectCreateOptions {
  alpha?: number;
  color?: number;
  drawDistance?: number;
  /** Seen on the map by every player of the dimension, at any distance; `true` by default, except on RockSandbox. */
  global?: boolean;
  name?: string;
  rotation?: number;
  scale?: number;
  shortRange?: boolean;
  sprite: number;
}

export interface IBlipsManager extends IWorldObjectsManager<IBlip> {
  create(options: IBlipCreateOptions): IBlip;
}
