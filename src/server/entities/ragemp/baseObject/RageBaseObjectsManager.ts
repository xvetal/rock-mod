import { type IBaseObjectsManager, type IBaseObjectsManagerOptions } from "../../common/baseObject/IBaseObjectsManager";
import { type RageBaseObject } from "./RageBaseObject";
import { RageBaseObjectsIterator } from "./RageBaseObjectsIterator";
import { RockMod } from "../../../RockMod";
import { type BaseObjectType, type IBaseObjectDto, ServerToClientEventName } from "../../../../shared";
import { ServerInternalEventName } from "../../../net/common/events/types";

export interface IRageBaseObjectsManagerOptions extends IBaseObjectsManagerOptions {
  /** The manager unregisters its objects itself, so `entityDestroyed` must not. */
  ownsRemoval?: boolean;
}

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

    if (options.ownsRemoval) {
      return;
    }

    mp.events.add("entityDestroyed", (mpEntity) => {
      if (mpEntity.type !== this._baseObjectsType) {
        return;
      }

      // The id may already belong to a new entity, or the object may be gone after a manual destroy.
      const baseObject = this.findByID(mpEntity.id);
      if (baseObject?.isSameEntity(mpEntity)) {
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

  /** Registers a freshly created platform object; on failure destroys it so it is not left without an owner. */
  protected registerNewBaseObject(baseObject: T): void {
    try {
      this.registerBaseObject(baseObject);
    } catch (error) {
      try {
        if (baseObject.isExists) baseObject.destroy();
      } catch (destroyError) {
        console.error(
          `[rock-mod] failed to roll back ${this._baseObjectsType} after a registration error`,
          destroyError,
        );
      }
      throw error;
    }
  }

  protected registerBaseObject(baseObject: T): void {
    const existing = this._baseObjects.get(baseObject.id);
    // The platform reuses ids: an entry whose platform object is gone is a missed removal, not a conflict.
    if (existing && existing !== baseObject && !existing.isExists) this.unregisterBaseObject(existing);
    if (this._baseObjects.has(baseObject.id)) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${baseObject.id} already exists`);
    }
    this._baseObjects.set(baseObject.id, baseObject);

    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityCreated, baseObject);
    RockMod.instance.net.events.emitAllClients(
      ServerToClientEventName.EntityCreated,
      this._toBaseObjectDto(baseObject),
    );
  }

  protected unregisterBaseObject(baseObject: T): void {
    if (!this._baseObjects.delete(baseObject.id)) {
      throw new Error(`BaseObject [${this._baseObjectsType}] with id ${baseObject.id} not found`);
    }

    RockMod.instance.net.events.emitInternal(ServerInternalEventName.EntityDestroyed, baseObject);
    RockMod.instance.net.events.emitAllClients(
      ServerToClientEventName.EntityDestroyed,
      this._toBaseObjectDto(baseObject),
    );
  }

  private _toBaseObjectDto(baseObject: T): IBaseObjectDto {
    return {
      type: baseObject.type,
      remoteId: baseObject.id,
    };
  }
}
