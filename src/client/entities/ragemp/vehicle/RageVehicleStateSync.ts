import {
  VEHICLE_NEON_SIDES,
  VEHICLE_STATE_META,
  readVehicleDoors,
  readVehicleExtras,
} from "@shared/internal/vehicleStateMeta";
import { readVehiclePartDamage } from "@shared/internal/vehiclePartDamage";
import { type RageVehicle } from "./RageVehicle";

/** A stream-in applies part damage again after this delay: the model and its parts finish loading. */
const PART_DAMAGE_REPEAT_MS = 1500;
const MODEL_WAIT_STEP_MS = 100;
const MODEL_WAIT_STEPS = 50;

const XENON_MOD = 22;
const STOCK_HEADLIGHT_COLOR = 255;

const APPLIED_KEYS: readonly string[] = [
  VEHICLE_STATE_META.neonSides,
  VEHICLE_STATE_META.tyreSmokeColor,
  VEHICLE_STATE_META.headlightColor,
  VEHICLE_STATE_META.indicatorMode,
  VEHICLE_STATE_META.engineHealth,
  VEHICLE_STATE_META.dirtLevel,
  VEHICLE_STATE_META.extras,
  VEHICLE_STATE_META.doors,
  VEHICLE_STATE_META.partDamage,
  VEHICLE_STATE_META.frozen,
];

function isVehicle(entity: EntityMp): boolean {
  return (entity.type as string) === "vehicle";
}

function toIndex(value: unknown): number | null {
  const numeric = Math.trunc(Number(value));
  return value === null || value === undefined || !Number.isFinite(numeric) || numeric < 0 ? null : numeric;
}

/** Applies vehicle state that RAGE does not sync itself: the server keeps it in entity variables. Paint finish and cabin colours are RAGE properties. */
export class RageVehicleStateSync {
  public constructor(private readonly _resolve: (mpVehicle: VehicleMp) => RageVehicle | null) {
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (!isVehicle(entity)) return;
      const vehicle = this._resolve(entity as VehicleMp);
      if (!vehicle) return;
      for (const key of APPLIED_KEYS) this._apply(vehicle, entity as VehicleMp, key, entity.getVariable(key), true);
    });

    for (const key of APPLIED_KEYS) {
      mp.events.addDataHandler(key, (entity: EntityMp, value: unknown) => {
        if (!isVehicle(entity) || !entity.handle) return;
        const vehicle = this._resolve(entity as VehicleMp);
        if (vehicle) this._apply(vehicle, entity as VehicleMp, key, value, false);
      });
    }
  }

  // On stream-in the model may still load: wait for it, apply, and apply once more a little later.
  private _applyPartDamage(vehicle: RageVehicle, entity: VehicleMp, streamIn: boolean): void {
    const value: unknown = entity.getVariable(VEHICLE_STATE_META.partDamage);
    if (value === null || value === undefined) return;
    const apply = (): void => {
      if (!mp.vehicles.exists(entity) || !entity.handle) return;
      try {
        vehicle.applyPartDamage(readVehiclePartDamage(entity.getVariable(VEHICLE_STATE_META.partDamage)));
      } catch (error) {
        console.warn("[RageVehicleStateSync] failed to apply part damage:", error);
      }
    };
    if (!streamIn) {
      apply();
      return;
    }
    let steps = 0;
    const waitModel = (): void => {
      if (!mp.vehicles.exists(entity)) return;
      if (!mp.game.streaming.hasModelLoaded(entity.model) && steps < MODEL_WAIT_STEPS) {
        steps += 1;
        setTimeout(waitModel, MODEL_WAIT_STEP_MS);
        return;
      }
      apply();
      setTimeout(apply, PART_DAMAGE_REPEAT_MS);
    };
    waitModel();
  }

  // On stream-in an unset key leaves the game's own state alone.
  private _apply(vehicle: RageVehicle, entity: VehicleMp, key: string, value: unknown, streamIn: boolean): void {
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
          // A dropped colour is the stock one; the xenon itself follows mod 22.
          if (index === null) {
            vehicle.setHeadlightColor(STOCK_HEADLIGHT_COLOR);
            return;
          }
          vehicle.toggleMod(XENON_MOD, true);
          vehicle.setHeadlightColor(index);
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
        case VEHICLE_STATE_META.extras: {
          const extras = readVehicleExtras(value);
          for (const id of Object.keys(extras)) vehicle.setExtraEnabled(Number(id), extras[id] === true);
          // Switching an extra rebuilds the body, which brings broken parts back.
          if (!streamIn) this._applyPartDamage(vehicle, entity, false);
          return;
        }
        case VEHICLE_STATE_META.doors: {
          // A door dropped from the targets stays as it is: the game decides it again.
          const doors = readVehicleDoors(value);
          for (const id of Object.keys(doors)) {
            if (doors[id] === true) vehicle.setDoorOpen(Number(id), false, streamIn);
            else vehicle.setDoorShut(Number(id), streamIn);
          }
          return;
        }
        case VEHICLE_STATE_META.partDamage: {
          // A cleared key comes with the server repair, which fixes the copy itself.
          if (!unset) this._applyPartDamage(vehicle, entity, streamIn);
          return;
        }
        case VEHICLE_STATE_META.frozen: {
          entity.freezePosition(value === true);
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
