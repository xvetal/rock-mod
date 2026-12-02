import { type IBaseObjectsManager, type IBaseObjectsManagerOptions } from "../../common/baseObject/IBaseObjectsManager";
import { type RageBaseObject } from "./RageBaseObject";
import { RageBaseObjectsIterator } from "./RageBaseObjectsIterator";
import { RockMod } from "../../../RockMod";
import { type BaseObjectType } from "@shared/entities";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";

export interface IRageBaseObjectsManagerOptions extends IBaseObjectsManagerOptions {}

export abstract class RageBaseObjectsManager<T extends RageBaseObject<EntityMp>>
  implements IBaseObjectsManager<RageBaseObject<EntityMp>>
{
  private readonly _baseObjects: Map<number, T>;

  private readonly _baseObjectsType: `${BaseObjectType}`;

  protected readonly _iterator: RageBaseObjectsIterator<T>;

  protected get baseObjects(): ReadonlyMap<number, T> {
    return this._baseObjects;
  }

  public get iterator(): RageBaseObjectsIterator<T> {
    return this._iterator;
  }

  protected constructor(options: IRageBaseObjectsManagerOptions) {
    this._baseObjects = new Map();
    this._baseObjectsType = options.baseObjectsType;
    this._iterator = new RageBaseObjectsIterator(this._baseObjects);

    mp.events.add("entityDestroyed", (mpEntity) => {
      if (mpEntity.type === this._baseObjectsType) {
        const baseObject = this.findByID(mpEntity.id);
        // The id may already belong to a newer entity registered after a synchronous removal.
        if (!baseObject || !baseObject.isSameEntity(mpEntity)) {
          return;
        }
        this.unregisterBaseObject(baseObject);
      }
    });
  }

  public getByID(id: number): T {
    const baseObject = this.findByID(id);

    if (!baseObject) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${id} not found`);
    }

    return baseObject;
  }

  public findByID(id: number): T | null {
    const baseObject = this._baseObjects.get(id);

    return baseObject ?? null;
  }

  public getByRemoteID(remoteId: number): T {
    const baseObject = this.findByRemoteID(remoteId);

    if (!baseObject) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${remoteId} not found`);
    }

    return baseObject;
  }

  public findByRemoteID(remoteId: number): T | null {
    const baseObject = Array.from(this._baseObjects.values()).find((obj) => obj.remoteId === remoteId);

    return baseObject ?? null;
  }

  public deleteById(id: number): T {
    const object = this.getByID(id);

    object.destroy();

    return object;
  }

  protected registerBaseObject(baseObject: T): void {
    const id = baseObject.id;
    const existing = this._baseObjects.get(id);
    if (existing) {
      if (existing === baseObject || existing.wrapsSameEntity(baseObject)) {
        throw new Error(`BaseObject [${this._baseObjectsType}] with id ${id} already exists`);
      }
      // RAGE reuses an id only after its entity is gone, so the old entry is stale.
      this._removeEntry(id, existing);
    }
    this._baseObjects.set(id, baseObject);
    baseObject.bindDestroyHandler(() => {
      if (this._baseObjects.get(id) === baseObject) this._removeEntry(id, baseObject);
    });

    RockMod.instance.net.events.emitInternal(ClientInternalEventName.EntityCreated, baseObject);
  }

  protected unregisterBaseObject(baseObject: T): void {
    if (this._baseObjects.get(baseObject.id) !== baseObject) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${baseObject.id} not found`);
    }

    this._removeEntry(baseObject.id, baseObject);
  }

  private _removeEntry(id: number, baseObject: T): void {
    this._baseObjects.delete(id);
    baseObject.bindDestroyHandler(null);

    RockMod.instance.net.events.emitInternal(ClientInternalEventName.EntityDestroyed, baseObject);
  }
}
