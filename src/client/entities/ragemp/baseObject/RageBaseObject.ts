import { type BaseObjectType } from "@shared/entities";
import { type IBaseObject, type IBaseObjectOptions } from "../../common/baseObject/IBaseObject";

export interface IRageBaseObjectOptions<T extends EntityMp> extends IBaseObjectOptions {
  mpEntity: T;
}

export abstract class RageBaseObject<T extends EntityMp = EntityMp> implements IBaseObject {
  private readonly _mpEntity: T;

  private _onDestroy: (() => void) | null = null;

  public get id(): number {
    return this._mpEntity.id;
  }

  public get remoteId(): number {
    return this.mpEntity.remoteId;
  }

  public get handle(): number {
    return this.mpEntity.handle;
  }

  public get type(): BaseObjectType {
    return this._mpEntity.type as unknown as BaseObjectType;
  }

  public get isExists(): boolean {
    // Contract: never throws; RAGE raises "Expired multiplayer object" for a removed entity.
    try {
      return this._mpEntity.isExists();
    } catch {
      return false;
    }
  }

  public destroy(): void {
    this.mpEntity.destroy();

    const onDestroy = this._onDestroy;
    this._onDestroy = null;
    onDestroy?.();
  }

  public isSameEntity(mpEntity: EntityMp): boolean {
    return this._mpEntity === mpEntity;
  }

  public wrapsSameEntity(other: RageBaseObject<EntityMp>): boolean {
    return this._mpEntity === other._mpEntity;
  }

  /** Lets the owning pool drop the entry in the same frame; RAGE fires no entityDestroyed for local entities. */
  public bindDestroyHandler(handler: (() => void) | null): void {
    this._onDestroy = handler;
  }

  protected get mpEntity(): T {
    return this._mpEntity;
  }

  protected constructor(options: IRageBaseObjectOptions<T>) {
    this._mpEntity = options.mpEntity;
  }
}
