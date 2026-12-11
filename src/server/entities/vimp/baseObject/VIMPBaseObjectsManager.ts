import { type IBaseObjectsManager, type IBaseObjectsManagerOptions } from "../../common/baseObject/IBaseObjectsManager";
import { type VIMPBaseObject } from "./VIMPBaseObject";
import { VIMPBaseObjectsIterator } from "./VIMPBaseObjectsIterator";
import { type BaseObjectType } from "../../../../shared";
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";

export interface IVIMPBaseObjectsManagerOptions extends IBaseObjectsManagerOptions {}

export abstract class VIMPBaseObjectsManager<T extends VIMPBaseObject> implements IBaseObjectsManager<T> {
  private readonly _baseObjects: Map<number, T>;

  private readonly _baseObjectsType: `${BaseObjectType}`;

  protected readonly _iterator: VIMPBaseObjectsIterator<T>;

  protected get baseObjects(): ReadonlyMap<number, T> {
    return this._baseObjects;
  }

  protected get baseObjectsType(): `${BaseObjectType}` {
    return this._baseObjectsType;
  }

  public get iterator(): VIMPBaseObjectsIterator<T> {
    return this._iterator;
  }

  protected constructor(options: IVIMPBaseObjectsManagerOptions) {
    this._baseObjects = new Map();
    this._baseObjectsType = options.baseObjectsType;
    this._iterator = new VIMPBaseObjectsIterator(this._baseObjects);
  }

  public getByID(id: number): T {
    const baseObject = this.findByID(id);

    if (!baseObject) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${id} not found`);
    }

    return baseObject;
  }

  public findByID(id: number): T | null {
    return this._baseObjects.get(id) ?? null;
  }

  protected registerBaseObject(baseObject: T): void {
    const existing = this._baseObjects.get(baseObject.id);
    // The platform reuses ids: an entry whose platform object is gone is a missed removal, not a conflict.
    if (existing && existing !== baseObject && !existing.isExists) this.releaseBaseObject(existing);
    if (this._baseObjects.has(baseObject.id)) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${baseObject.id} already exists`);
    }
    this._baseObjects.set(baseObject.id, baseObject);
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityCreated, baseObject);
  }

  /** Registers a freshly created platform object; on failure destroys it so it is not left without an owner. */
  protected registerNewBaseObject(baseObject: T): void {
    try {
      this.registerBaseObject(baseObject);
    } catch (error) {
      try {
        baseObject.destroy();
      } catch (destroyError) {
        console.error(
          `[rock-mod] failed to roll back ${this._baseObjectsType} after a registration error`,
          destroyError,
        );
      }
      throw error;
    }
  }

  /** Drops the entry for this object if it is still registered; safe to call repeatedly. */
  protected releaseBaseObject(baseObject: T): void {
    let id = baseObject.id;
    if (this._baseObjects.get(id) !== baseObject) {
      const found = [...this._baseObjects].find(([, registered]) => registered === baseObject);
      if (!found) return;
      id = found[0];
    }
    this._baseObjects.delete(id);
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityDestroyed, baseObject);
  }

  /** Drops the entry under this platform id if its object is gone. */
  protected releaseBaseObjectByID(id: number): void {
    const baseObject = this._baseObjects.get(id);
    // A live object under this id is a newer one that reused it.
    if (!baseObject || baseObject.isExists) return;
    this._baseObjects.delete(id);
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityDestroyed, baseObject);
  }

  protected unregisterBaseObject(baseObject: T): void {
    if (!this._baseObjects.delete(baseObject.id)) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${baseObject.id} not found`);
    }
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityDestroyed, baseObject);
  }
}
