import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RageVehicle } from "./RageVehicle";
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";
import { type IVehicleCreateOptions, type IVehiclesManager } from "../../common/vehicle/IVehiclesManager";

export interface IRageVehicleCreateOptions extends IVehicleCreateOptions {}

export class RageVehiclesManager extends RageEntitiesManager<RageVehicle> implements IVehiclesManager {
  public constructor() {
    super({
      baseObjectsType: "vehicle",
    });
    mp.events.add("vehicleDeath", (mpVehicle: VehicleMp) => {
      const vehicle = this.findByID(mpVehicle.id);
      if (!vehicle) return;
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.VehicleDeath, vehicle);
    });
  }

  public create(options: IRageVehicleCreateOptions): RageVehicle {
    const { model, position, dimension, rotation, engine, locked } = options;

    const mpEntity = mp.vehicles.new(model, new mp.Vector3(position), {
      dimension: this.physicalDimension(dimension),
      heading: rotation.z,
      engine,
      locked,
    });
    mpEntity.rotation = new mp.Vector3(rotation);
    mpEntity.isExists = (): boolean => mp.vehicles.exists(mpEntity);

    const vehicle = new RageVehicle({ mpEntity, rotation });
    this.registerNewBaseObject(vehicle);

    return vehicle;
  }
}
