import { type IVehicleCreateOptions, type IVehiclesManager } from "../../common/vehicle/IVehiclesManager";
import { VIMPEntitiesManager } from "../entity/VIMPEntitiesManager";
import { VIMPVehicle } from "./VIMPVehicle";
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";

export interface IVIMPVehicleCreateOptions extends IVehicleCreateOptions {}

export class VIMPVehiclesManager extends VIMPEntitiesManager<VIMPVehicle> implements IVehiclesManager {
  public constructor() {
    super({
      baseObjectsType: "vehicle",
    });
    // The platform announces every vehicle removal, including ones not made through this wrapper.
    vimp.on("vehicleDestroyed", (vimpVehicle: { id: number }) => this.releaseBaseObjectByID(vimpVehicle.id));
    // Builds without health sync never dispatch it; subscribing to an unknown event is harmless.
    vimp.on("vehicleDeath", (vimpVehicle: { id: number }) => {
      const vehicle = this.findByID(vimpVehicle.id);
      if (!vehicle) return;
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.VehicleDeath, vehicle);
    });
    vimp.on("vehicleTrailerAttached", (vimpVehicle, tractor, kind) => {
      const vehicle = this.findByID(vimpVehicle.id);
      if (!vehicle) return;
      const cab = tractor ? this.findByID(tractor.id) : null;
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.VehicleTrailerAttached, vehicle, cab, kind);
    });
    vimp.on("vehicleTrailerDetached", (vimpVehicle, tractor, reason) => {
      const vehicle = this.findByID(vimpVehicle.id);
      if (!vehicle) return;
      const cab = tractor ? this.findByID(tractor.id) : null;
      RockMod.instance.net.events.emitInternal(ServerInternalEventName.VehicleTrailerDetached, vehicle, cab, reason);
    });
  }

  public create(options: IVIMPVehicleCreateOptions): VIMPVehicle {
    const { model, position, rotation, engine, dimension, locked } = options;
    const createOptions: {
      dimension: number;
      engineOn: boolean;
      lockState: number;
      numberPlate?: string;
      numberPlateType?: number;
    } = {
      dimension,
      engineOn: engine,
      lockState: locked ? 2 : 1,
    };

    if (options.numberPlate !== undefined) createOptions.numberPlate = options.numberPlate;
    if (options.numberPlateType !== undefined) createOptions.numberPlateType = options.numberPlateType;

    const vimpVehicle = vimp.vehicles.create(
      vimp.hash(model),
      position.x,
      position.y,
      position.z,
      rotation.z,
      createOptions,
    );
    if (!vimpVehicle) {
      throw new Error("VIMPVehiclesManager.create: vimp.vehicles.create failed (server full?)");
    }
    // Creation takes only the heading; pitch and roll are set afterwards.
    if (rotation.x !== 0 || rotation.y !== 0) {
      vimpVehicle.rotation = { x: rotation.x, y: rotation.y, z: rotation.z };
    }

    const vehicle = new VIMPVehicle({
      vimpVehicle,
      onDestroy: (v): void => this.releaseBaseObject(v),
    });
    this.registerNewBaseObject(vehicle);

    return vehicle;
  }
}
