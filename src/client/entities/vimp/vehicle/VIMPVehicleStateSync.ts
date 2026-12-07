import type { StreamSyncedMetaChangePayload, Vehicle as VimpClientVehicle } from "@vimp-mp/types/client";
import { VEHICLE_STATE_META, readVehicleExtras } from "@shared/internal/vehicleStateMeta";
import { type IVehicle } from "../../common/vehicle/IVehicle";

/** Applies vehicle state the server keeps in stream-synced meta and the platform does not sync itself. */
export class VIMPVehicleStateSync {
  public constructor(private readonly _resolve: (remoteId: number) => IVehicle | null) {}

  public register(): void {
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Vehicle) return;
      if (payload.key !== VEHICLE_STATE_META.extras) return;
      this._applyExtras(payload.entityId, payload.newValue);
    });
    vimp.on("vehicleStreamIn", (vehicle: VimpClientVehicle | null): void => {
      if (vehicle?.remoteId === null || vehicle?.remoteId === undefined) return;
      const value = vimp.entities.getStreamSyncedMeta(
        vimp.entities.ENTITY_TYPE.Vehicle,
        vehicle.remoteId,
        VEHICLE_STATE_META.extras,
      );
      this._applyExtras(vehicle.remoteId, value);
    });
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
