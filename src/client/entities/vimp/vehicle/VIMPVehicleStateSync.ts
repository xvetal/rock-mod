import type { StreamSyncedMetaChangePayload, Vehicle as VimpClientVehicle } from "@vimp-mp/types/client";
import { VEHICLE_STATE_META, readVehicleDoors, readVehicleExtras } from "@shared/internal/vehicleStateMeta";
import { type IVehicle } from "../../common/vehicle/IVehicle";

/** Applies vehicle state the server keeps in stream-synced meta and the platform does not sync itself. */
export class VIMPVehicleStateSync {
  public constructor(private readonly _resolve: (remoteId: number) => IVehicle | null) {}

  public register(): void {
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Vehicle) return;
      if (payload.key === VEHICLE_STATE_META.extras) this._applyExtras(payload.entityId, payload.newValue);
      else if (payload.key === VEHICLE_STATE_META.doors) this._applyDoors(payload.entityId, payload.newValue, false);
    });
    vimp.on("vehicleStreamIn", (vehicle: VimpClientVehicle | null): void => {
      if (vehicle?.remoteId === null || vehicle?.remoteId === undefined) return;
      const value = vimp.entities.getStreamSyncedMeta(
        vimp.entities.ENTITY_TYPE.Vehicle,
        vehicle.remoteId,
        VEHICLE_STATE_META.extras,
      );
      this._applyExtras(vehicle.remoteId, value);
      const doors = vimp.entities.getStreamSyncedMeta(
        vimp.entities.ENTITY_TYPE.Vehicle,
        vehicle.remoteId,
        VEHICLE_STATE_META.doors,
      );
      this._applyDoors(vehicle.remoteId, doors, true);
    });
  }

  // Door targets of a server without door control; a dropped door is left to the game.
  private _applyDoors(remoteId: number, value: unknown, instant: boolean): void {
    const doors = readVehicleDoors(value);
    const ids = Object.keys(doors);
    if (ids.length === 0) return;
    const vehicle = this._resolve(remoteId);
    if (!vehicle || !vehicle.handle) return;
    for (const id of ids) {
      try {
        if (doors[id] === true) vehicle.setDoorOpen(Number(id), false, instant);
        else vehicle.setDoorShut(Number(id), instant);
      } catch (error) {
        console.warn(`[VIMPVehicleStateSync] failed to apply door ${id}:`, error);
      }
    }
  }

  private _applyExtras(remoteId: number, value: unknown): void {
    const extras = readVehicleExtras(value);
    const ids = Object.keys(extras);
    if (ids.length === 0) return;
    const vehicle = this._resolve(remoteId);
    if (!vehicle || !vehicle.handle) return;
    for (const id of ids) {
      try {
        vehicle.setExtraEnabled(Number(id), extras[id] === true);
      } catch (error) {
        console.warn(`[VIMPVehicleStateSync] failed to apply extra ${id}:`, error);
      }
    }
  }
}
