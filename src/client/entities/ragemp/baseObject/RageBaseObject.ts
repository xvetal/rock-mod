import { type BaseObjectType } from "@shared/entities";
import { type IBaseObject, type IBaseObjectOptions } from "../../common/baseObject/IBaseObject";

export interface IRageBaseObjectOptions<T extends EntityMp> extends IBaseObjectOptions {
  mpEntity: T;
}

export abstract class RageBaseObject<T extends EntityMp = EntityMp> implements IBaseObject {
  private readonly _mpEntity: T;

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
  }

  protected get mpEntity(): T {
    return this._mpEntity;
  }

  protected constructor(options: IRageBaseObjectOptions<T>) {
    this._mpEntity = options.mpEntity;
  }
}
