import { type IObjectCreateOptions, type IObjectsManager } from "../../common/object/IObjectsManager";
import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RageObject } from "./RageObject";
import { setObjectPhysicsMeta } from "../../common/object/objectPhysicsMeta";

export interface IRageObjectCreateOptions extends IObjectCreateOptions {}

export class RageObjectsManager extends RageEntitiesManager<RageObject> implements IObjectsManager {
  public constructor() {
    super({
      baseObjectsType: "object",
    });
  }

  public create(options: IRageObjectCreateOptions): RageObject {
    const { model, position, dimension, rotation, alpha } = options;

    const mpEntity = mp.objects.new(model, new mp.Vector3(position), {
      dimension: this.physicalDimension(dimension),
      rotation: new mp.Vector3(rotation),
      alpha,
    });
    mpEntity.isExists = (): boolean => mp.objects.exists(mpEntity);

    const object = new RageObject({ mpEntity, rotation });
    setObjectPhysicsMeta(object, options);
    this.registerNewBaseObject(object);

    return object;
  }
}
