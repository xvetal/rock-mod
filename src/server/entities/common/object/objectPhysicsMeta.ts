import { OBJECT_PHYSICS_META } from "../../../../shared/internal/objectPhysicsMeta";
import { type IObject } from "./IObject";
import { type IObjectCreateOptions } from "./IObjectsManager";

/** Publishes collidable/frozen create flags for platforms that apply them on the client. */
export function setObjectPhysicsMeta(object: IObject, options: IObjectCreateOptions): void {
  if (options.collidable === true) object.setNetData(OBJECT_PHYSICS_META.collidable, true);
  if (options.frozen === true) object.setNetData(OBJECT_PHYSICS_META.frozen, true);
}
