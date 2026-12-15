import { BaseObjectType } from "@shared/entities";
import { ATTACHMENT_OBJECT_META_KEY, readAttachmentObjectTag } from "@shared/sync/attachments";
import { type IBaseObject, type IObject } from "../entities";
import { type INetManager } from "../net/common/INetManager";
import { ClientInternalEventName } from "../net/common/events/types";
import { type AttachmentsParent } from "./AttachmentsApplier";

function itemKey(type: string, parentId: number, key: string): string {
  return `${type}:${parentId}:${key}`;
}

/** Server objects the platform attaches itself, found by the item tag they carry while streamed in. */
export class NativeAttachmentObjects {
  private readonly _byItem = new Map<string, IObject>();

  private readonly _itemOf = new Map<IObject, string>();

  public constructor(private readonly _net: INetManager) {}

  public register(): void {
    this._net.dataHandler.addDataHandler(ATTACHMENT_OBJECT_META_KEY, (entity, value) => this._index(entity, value));
    this._net.events.onInternal({
      [ClientInternalEventName.EntityStreamIn]: (entity: IBaseObject): void => {
        if (entity.type !== BaseObjectType.Object) return;
        this._index(entity, (entity as IObject).getVariable(ATTACHMENT_OBJECT_META_KEY));
      },
      [ClientInternalEventName.EntityStreamOut]: (entity: IBaseObject): void => this._forget(entity),
      [ClientInternalEventName.EntityDestroyed]: (entity: IBaseObject): void => this._forget(entity),
    });
  }

  public getObject(parent: AttachmentsParent, key: string): IObject | null {
    const remoteId = parent.remoteId;
    if (remoteId === null) return null;
    const object = this._byItem.get(itemKey(parent.type, remoteId, key));
    return object && object.isExists ? object : null;
  }

  private _index(entity: IBaseObject, value: unknown): void {
    if (entity.type !== BaseObjectType.Object) return;
    this._forget(entity);
    const tag = readAttachmentObjectTag(value);
    if (!tag) return;
    const object = entity as IObject;
    const item = itemKey(tag.t, tag.p, tag.k);
    this._byItem.set(item, object);
    this._itemOf.set(object, item);
  }

  private _forget(entity: IBaseObject): void {
    if (entity.type !== BaseObjectType.Object) return;
    const object = entity as IObject;
    const item = this._itemOf.get(object);
    if (item === undefined) return;
    this._itemOf.delete(object);
    if (this._byItem.get(item) === object) this._byItem.delete(item);
  }
}
