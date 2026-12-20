import { type IBaseObject } from "./IBaseObject";
import { type IBaseObjectsIterator } from "./IBaseObjectsIterator";
import { type BaseObjectType } from "../../../../shared";

export interface IBaseObjectsManagerOptions {
  baseObjectsType: `${BaseObjectType}`;
}

export interface IBaseObjectCreateOptions {}

export interface IBaseObjectsManager<T extends IBaseObject> {
  /** Current number of objects in iterator.all(), not the pool capacity. */
  get count(): number;
  get iterator(): IBaseObjectsIterator<T>;
  getByID(id: number): T;
  findByID(id: number): T | null;
}
