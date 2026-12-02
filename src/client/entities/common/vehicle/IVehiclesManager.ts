import { type IEntitiesManager, type IEntityCreateOptions } from "../entity/IEntitiesManager";
import { type IVehicle } from "./IVehicle";

export interface IVehicleCreateOptions extends IEntityCreateOptions {
  engine: boolean;
  locked: boolean;
  numberPlate?: string;
  numberPlateType?: number;
}

export interface IVehiclesManager extends IEntitiesManager<IVehicle> {
  create(options: IVehicleCreateOptions): IVehicle;
  getDisplayNameFromVehicleModel(modelHash: number): string;
  /** Vehicle by its game handle, or null when the handle is not a known vehicle. */
  findByHandle(handle: number): IVehicle | null;
}
