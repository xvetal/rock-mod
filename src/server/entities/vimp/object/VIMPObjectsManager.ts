import { type IObjectCreateOptions, type IObjectsManager } from "../../common/object/IObjectsManager";
import type { ObjectCreateOptions } from "@vimp-mp/types/server";
import { VIMPEntitiesManager } from "../entity/VIMPEntitiesManager";
import { VIMPObject, type IVIMPObjectNative } from "./VIMPObject";

export interface IVIMPObjectCreateOptions extends IObjectCreateOptions {}

let noPhysicsWarned = false;

/** Create flags `frozen` and `collidable` through the server object; older servers drop them with a warning. */
function applyPhysics(vimpObject: IVIMPObjectNative, options: IObjectCreateOptions): void {
  if (options.frozen !== true && options.collidable !== true) return;
  if (vimp.supportsEntityPhysics !== true || !vimpObject.setCollision) {
    if (!noPhysicsWarned) {
      noPhysicsWarned = true;
      console.warn("[rock-mod] VIMP: no vimp.supportsEntityPhysics; object frozen/collidable flags are dropped");
    }
    return;
  }
  if (options.frozen === true) vimpObject.frozen = true;
  if (options.collidable === true) vimpObject.setCollision(true, true);
}

export class VIMPObjectsManager extends VIMPEntitiesManager<VIMPObject> implements IObjectsManager {
  public constructor() {
    super({
      baseObjectsType: "object",
    });
    vimp.on("objectDestroyed", (vimpObject: { id: number }) => this.releaseBaseObjectByID(vimpObject.id));
  }

  public create(options: IVIMPObjectCreateOptions): VIMPObject {
    const { model, position, dimension, rotation, alpha, placeOnGround } = options;

    const extras: ObjectCreateOptions = { dimension, alpha };
    if (placeOnGround !== undefined) {
      extras.placeOnGround = placeOnGround;
    }

    const vimpObject = vimp.objects.create(
      vimp.hash(model),
      position.x,
      position.y,
      position.z,
      rotation.x,
      rotation.y,
      rotation.z,
      extras,
    ) as IVIMPObjectNative | null;

    if (!vimpObject) {
      throw new Error("VIMPObjectsManager.create: vimp.objects.create failed (server full?)");
    }

    const object = new VIMPObject({
      vimpObject,
      alpha,
      onDestroy: (o): void => this.releaseBaseObject(o),
    });
    applyPhysics(vimpObject, options);
    this.registerNewBaseObject(object);

    return object;
  }
}
