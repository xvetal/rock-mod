import { type IPedCreateOptions, type IPedsManager } from "../../common";
import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RagePed } from "./RagePed";

export interface IRagePedCreateOptions extends IPedCreateOptions {}

export class RagePedsManager extends RageEntitiesManager<RagePed> implements IPedsManager {
  public constructor() {
    super({
      baseObjectsType: "ped",
    });
  }

  public create(options: IRagePedCreateOptions): RagePed {
    const { model, frozen, invincible = false, dynamic = false, position, dimension, rotation } = options;

    const mpEntity = mp.peds.new(mp.joaat(model), new mp.Vector3(position), {
      dimension: this.physicalDimension(dimension, true),
      heading: rotation.z,
      frozen,
      invincible,
      dynamic,
      // A dynamic ped must hand over to another controller when the current one leaves.
      ...(dynamic ? { lockController: false } : {}),
    });
    mpEntity.isExists = (): boolean => mp.peds.exists(mpEntity);

    const ped = new RagePed({ mpEntity, rotation });
    ped.keepRequestedDimension(dimension ?? 0);
    this.registerNewBaseObject(ped);

    return ped;
  }
}
