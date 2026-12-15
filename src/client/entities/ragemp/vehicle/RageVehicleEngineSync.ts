import { type RageVehicle } from "./RageVehicle";

const CHECK_INTERVAL_MS = 250;

const GET_PED_IN_VEHICLE_SEAT = "0xBB40DD2270B65366";

/**
 * RAGE lets the driver's game start the engine on entry and by key: the driver's client holds the engine
 * the server decided (`syncedEngineOn`). A dead engine (health at or below 0) is not forced on.
 */
export class RageVehicleEngineSync {
  private _lastCheckAt = 0;

  public constructor(private readonly _resolve: (mpVehicle: VehicleMp) => RageVehicle | null) {
    mp.events.add("render", () => {
      const now = Date.now();
      if (now - this._lastCheckAt < CHECK_INTERVAL_MS) return;
      this._lastCheckAt = now;
      try {
        this._hold();
      } catch (error) {
        console.warn("[VehicleEngineSync] failed to hold the engine:", error);
      }
    });
  }

  private _hold(): void {
    const local = mp.players.local;
    const mpVehicle = local?.vehicle;
    if (!mpVehicle || !mp.vehicles.exists(mpVehicle) || !mpVehicle.handle) return;
    if (Number(mp.game.invoke(GET_PED_IN_VEHICLE_SEAT, mpVehicle.handle, -1, false)) !== local.handle) return;

    const vehicle = this._resolve(mpVehicle);
    if (!vehicle) return;
    const wanted = vehicle.syncedEngineOn;
    if (vehicle.isEngineRunning === wanted) return;
    if (wanted && vehicle.engineHealth <= 0) return;
    vehicle.setEngineOn(wanted, true, true);
  }
}
