import { type IPedCreateOptions, type IPedsManager } from "../../common";
import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RagePed } from "./RagePed";
import { rageClientDimensions } from "../worldObject/RageDimensions";

export interface IRagePedCreateOptions extends IPedCreateOptions {}

export class RagePedsManager extends RageEntitiesManager<RagePed> implements IPedsManager {
  public constructor() {
    super({
      baseObjectsType: "ped",
    });
  }

  public create(options: IRagePedCreateOptions): RagePed {
    const { model, position, dimension, rotation } = options;

    const mpEntity = mp.peds.new(
      mp.game.joaat(model),
      new mp.Vector3(position),
      rotation.z,
      rageClientDimensions.toPhysicalForPed(dimension),
    );
    mpEntity.isExists = (): boolean => mp.peds.exists(mpEntity);

    // A pool sync can adopt the new entity before this call returns; reuse that wrapper.
    const existing = this.findByID(mpEntity.id);
    const ped = existing?.isSameEntity(mpEntity) ? existing : new RagePed({ mpEntity });
    ped.adoptDimension(dimension);
    if (ped !== existing) this.registerBaseObject(ped);

    return ped;
  }

  // A server ped arrives through streaming without being registered here; adopt it from the RageMP pool.
  public override findByRemoteID(remoteId: number): RagePed | null {
    const registered = super.findByRemoteID(remoteId);
    if (registered && !registered.isExists) {
      this.unregisterBaseObject(registered);
    } else if (registered) {
      return registered;
    }

    const mpPed = mp.peds.atRemoteId(remoteId);
    if (!mpPed || !mp.peds.exists(mpPed)) {
      return null;
    }

    return this.registerById(mpPed.id);
  }

  public syncWithMpPool(): void {
    for (const mpPed of mp.peds.toArray()) {
      this.registerById(mpPed.id);
    }
  }

  public registerById(id: number): RagePed {
    const existingPed = this.findByID(id);
    if (existingPed) {
      return existingPed;
    }

    const mpPed = mp.peds.at(id);

    mpPed.isExists = (): boolean => mp.peds.exists(mpPed);
    const ped = new RagePed({
      mpEntity: mpPed,
    });
    this.registerBaseObject(ped);

    return ped;
  }
}
