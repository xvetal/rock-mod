import { VEHICLE_NEON_SIDES, VEHICLE_STATE_META } from "@shared/internal/vehicleStateMeta";
import { type RageVehicle } from "./RageVehicle";

const XENON_MOD = 22;

const APPLIED_KEYS: readonly string[] = [
  VEHICLE_STATE_META.neonSides,
  VEHICLE_STATE_META.paintType,
  VEHICLE_STATE_META.tyreSmokeColor,
  VEHICLE_STATE_META.headlightColor,
  VEHICLE_STATE_META.dashboardColor,
  VEHICLE_STATE_META.interiorColor,
  VEHICLE_STATE_META.indicatorMode,
  VEHICLE_STATE_META.engineHealth,
  VEHICLE_STATE_META.dirtLevel,
];

function isVehicle(entity: EntityMp): boolean {
  return (entity.type as string) === "vehicle";
}

function toIndex(value: unknown): number | null {
  const numeric = Math.trunc(Number(value));
  return value === null || value === undefined || !Number.isFinite(numeric) || numeric < 0 ? null : numeric;
}

/** Applies vehicle state that RAGE does not sync itself: the server keeps it in entity variables. */
export class RageVehicleStateSync {
  public constructor(private readonly _resolve: (mpVehicle: VehicleMp) => RageVehicle | null) {
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (!isVehicle(entity)) return;
      const vehicle = this._resolve(entity as VehicleMp);
      if (!vehicle) return;
      for (const key of APPLIED_KEYS) this._apply(vehicle, key, entity.getVariable(key), true);
    });

    for (const key of APPLIED_KEYS) {
      mp.events.addDataHandler(key, (entity: EntityMp, value: unknown) => {
        if (!isVehicle(entity) || !entity.handle) return;
        const vehicle = this._resolve(entity as VehicleMp);
        if (vehicle) this._apply(vehicle, key, value, false);
      });
    }
  }

  // On stream-in an unset key leaves the game's own state alone.
  private _apply(vehicle: RageVehicle, key: string, value: unknown, streamIn: boolean): void {
    const unset = value === null || value === undefined;
    if (unset && streamIn) return;

    try {
      switch (key) {
        case VEHICLE_STATE_META.neonSides: {
          const sides = Array.isArray(value) ? value.map((side) => Math.trunc(Number(side))) : [];
          for (let side = 0; side < VEHICLE_NEON_SIDES; side += 1) {
            vehicle.setNeonLightEnabled(side, sides.includes(side));
          }
          return;
        }
        case VEHICLE_STATE_META.tyreSmokeColor: {
          const color = value as { r?: unknown; g?: unknown; b?: unknown } | null;
          if (color) vehicle.setTyreSmokeColor(Number(color.r) || 0, Number(color.g) || 0, Number(color.b) || 0);
          return;
        }
        case VEHICLE_STATE_META.headlightColor: {
          const index = toIndex(value);
          if (index === null) return;
          vehicle.toggleMod(XENON_MOD, true);
          vehicle.setHeadlightColor(index);
          return;
        }
        case VEHICLE_STATE_META.paintType: {
          const paintType = toIndex(value);
          if (paintType === null) return;
          // The paint type resets the extra colours, so they are put back.
          const extra = vehicle.getExtraColours();
          vehicle.setModColor1(paintType, 1, extra.pearlescentColor);
          vehicle.setExtraColours(extra.pearlescentColor, extra.wheelColor);
          return;
        }
        case VEHICLE_STATE_META.dashboardColor: {
          const index = toIndex(value);
          if (index !== null) vehicle.setDashboardColor(index);
          return;
        }
        case VEHICLE_STATE_META.interiorColor: {
          const index = toIndex(value);
          if (index !== null) vehicle.setInteriorColor(index);
          return;
        }
        case VEHICLE_STATE_META.indicatorMode: {
          const mode = unset ? "off" : String(value);
          vehicle.applyIndicatorLights(mode === "left" || mode === "hazard", mode === "right" || mode === "hazard");
          return;
        }
        case VEHICLE_STATE_META.engineHealth: {
          // The server clears the key once synced; clearing is not a reset.
          const health = Number(value);
          if (!unset && Number.isFinite(health)) vehicle.setEngineHealth(health);
          return;
        }
        case VEHICLE_STATE_META.dirtLevel: {
          const level = Number(value);
          if (!unset && Number.isFinite(level)) vehicle.setDirtLevel(level);
          return;
        }
        default:
          return;
      }
    } catch (error) {
      console.warn(`[RageVehicleStateSync] failed to apply ${key}:`, error);
    }
  }
}
