import { OBJECT_PHYSICS_META } from "@shared/internal/objectPhysicsMeta";
import { type IEntity } from "../entity";

/** Applies the server's collidable/frozen create flags to a streamed-in object. */
export function applyObjectPhysicsMeta(object: IEntity): void {
  if (object.getSyncedMeta(OBJECT_PHYSICS_META.collidable) === true) object.setCollision(true, true);
  if (object.getSyncedMeta(OBJECT_PHYSICS_META.frozen) === true) object.freezePosition(true);
}
