/// <reference types="@vimp-mp/types/client" />

import { type IRGB } from "@shared/common/utils";
import { VEHICLE_NEON_SIDES, VEHICLE_STATE_META } from "@shared/internal/vehicleStateMeta";
import { type VIMPVehicle } from "./VIMPVehicle";

const META_KEYS = {
  wheelType: "rockMod:wheelType",
  mods: "rockMod:vehicleMods",
  windowTint: "rockMod:windowTint",
  customPrimaryColor: "rockMod:customPrimaryColor",
  customSecondaryColor: "rockMod:customSecondaryColor",
  neonEnabled: "rockMod:neonEnabled",
  neonColor: "rockMod:neonColor",
  pearlescentColor: "rockMod:pearlescentColor",
  wheelColor: "rockMod:wheelColor",
  neonSides: VEHICLE_STATE_META.neonSides,
  tyreSmokeColor: VEHICLE_STATE_META.tyreSmokeColor,
  headlightColor: VEHICLE_STATE_META.headlightColor,
  paintType: VEHICLE_STATE_META.paintType,
  dashboardColor: VEHICLE_STATE_META.dashboardColor,
  interiorColor: VEHICLE_STATE_META.interiorColor,
  indicatorMode: VEHICLE_STATE_META.indicatorMode,
} as const;

type TuningMetaKey = (typeof META_KEYS)[keyof typeof META_KEYS];

// Wheel type must precede the mods: changing it resets the wheel mods. Paint type goes after the extra colours it keeps.
const APPLY_ORDER: readonly TuningMetaKey[] = [
  META_KEYS.wheelType,
  META_KEYS.mods,
  META_KEYS.windowTint,
  META_KEYS.customPrimaryColor,
  META_KEYS.customSecondaryColor,
  META_KEYS.neonColor,
  META_KEYS.neonEnabled,
  META_KEYS.neonSides,
  META_KEYS.pearlescentColor,
  META_KEYS.wheelColor,
  META_KEYS.paintType,
  META_KEYS.tyreSmokeColor,
  META_KEYS.headlightColor,
  META_KEYS.dashboardColor,
  META_KEYS.interiorColor,
  META_KEYS.indicatorMode,
];

const TUNING_META_KEYS = new Set<string>(APPLY_ORDER);

const WHEEL_MOD_TYPES = [23, 24];

const TOGGLE_MOD_MIN = 17;

const TOGGLE_MOD_MAX = 22;

const STOCK_MOD_INDEX = -1;

const XENON_MOD = 22;

const DEFAULT_XENON_COLOR = 255;

interface IAppliedTuning {
  readonly handle: number;
  readonly mods: Map<number, number>;
  readonly values: Map<TuningMetaKey, string>;
  readonly stock: Map<TuningMetaKey, number>;
}

/** Applies tuning that the server keeps in `rockMod:*` stream-synced meta to streamed vehicles. */
export class VIMPVehicleTuningSync {
  private readonly _applied = new Map<number, IAppliedTuning>();

  public constructor(private readonly _findByRemoteId: (remoteId: number) => VIMPVehicle | null) {
    vimp.on("streamSyncedMetaChange", (payload) => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Vehicle || !TUNING_META_KEYS.has(payload.key)) return;
      const vehicle = this._findByRemoteId(payload.entityId);
      if (vehicle) this._applyKey(vehicle, payload.key as TuningMetaKey, payload.newValue);
    });
  }

  public applyAll(vehicle: VIMPVehicle): void {
    for (const key of APPLY_ORDER) {
      this._applyKey(vehicle, key, vehicle.getSyncedMeta(key));
    }
  }

  public forget(vehicle: VIMPVehicle): void {
    if (vehicle.remoteId !== null) this._applied.delete(vehicle.remoteId);
  }

  private _applyKey(vehicle: VIMPVehicle, key: TuningMetaKey, value: unknown): void {
    const state = this._getState(vehicle);
    if (!state) return;
    const cleared = value === undefined || value === null;

    switch (key) {
      case META_KEYS.mods:
        this._applyMods(vehicle, state, cleared ? {} : value);
        return;
      case META_KEYS.wheelType:
        this._applyStockable(
          state,
          key,
          value,
          () => vehicle.wheelType,
          (wheelType) => {
            vehicle.setWheelType(wheelType);
            for (const modType of WHEEL_MOD_TYPES) state.mods.delete(modType);
            this._applyMods(vehicle, state, vehicle.getSyncedMeta(META_KEYS.mods) ?? {});
          },
        );
        return;
      case META_KEYS.windowTint:
        this._applyStockable(
          state,
          key,
          value,
          () => vehicle.windowTint,
          (tint) => vehicle.setWindowTint(tint),
        );
        return;
      case META_KEYS.customPrimaryColor:
        if (cleared) {
          this._reset(state, key, () => vimp.natives.vehicle.clearVehicleCustomPrimaryColour(state.handle));
        } else {
          this._applyColor(state, key, value, (color) => vehicle.setCustomPrimaryColour(color));
        }
        return;
      case META_KEYS.customSecondaryColor:
        if (cleared) {
          this._reset(state, key, () => vimp.natives.vehicle.clearVehicleCustomSecondaryColour(state.handle));
        } else {
          this._applyColor(state, key, value, (color) => vehicle.setCustomSecondaryColour(color));
        }
        return;
      case META_KEYS.neonColor:
        if (cleared) {
          // The colour the vehicle had before the first applied value, packed as 0xRRGGBB.
          const stock = state.stock.get(key);
          if (stock === undefined) {
            state.values.delete(key);
          } else {
            this._reset(state, key, () =>
              vehicle.setNeonLightsColour({ r: (stock >> 16) & 0xff, g: (stock >> 8) & 0xff, b: stock & 0xff }),
            );
          }
        } else {
          if (!state.stock.has(key)) {
            const { r, g, b } = vimp.natives.vehicle.getVehicleNeonColour(state.handle);
            state.stock.set(key, ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff));
          }
          this._applyColor(state, key, value, (color) => vehicle.setNeonLightsColour(color));
        }
        return;
      case META_KEYS.neonEnabled:
        if (cleared) {
          this._reset(state, key, () => this._setNeon(vehicle, false));
        } else {
          this._apply(state, key, String(Boolean(value)), () => this._setNeon(vehicle, Boolean(value)));
        }
        return;
      case META_KEYS.neonSides:
        if (cleared || !Array.isArray(value)) {
          this._reset(state, key, () => this._setNeon(vehicle, false));
        } else {
          const sides = value.map((side) => Math.trunc(Number(side)));
          this._apply(state, key, sides.join(","), () => {
            for (let side = 0; side < VEHICLE_NEON_SIDES; side += 1) {
              vehicle.setNeonLightEnabled(side, sides.includes(side));
            }
          });
        }
        return;
      case META_KEYS.tyreSmokeColor:
        if (cleared) {
          state.values.delete(key);
        } else {
          this._applyColor(state, key, value, (color) => vehicle.setTyreSmokeColor(color.r, color.g, color.b));
        }
        return;
      case META_KEYS.headlightColor:
        if (cleared) {
          this._reset(state, key, () => vehicle.setHeadlightColor(DEFAULT_XENON_COLOR));
        } else {
          this._applyIndex(state, key, value, (index) => {
            vehicle.toggleMod(XENON_MOD, true);
            vehicle.setHeadlightColor(index);
          });
        }
        return;
      case META_KEYS.paintType:
        this._applyIndex(state, key, cleared ? null : value, (paintType) => {
          // The paint type resets the extra colours, so they are put back.
          const extra = vehicle.getExtraColours();
          vehicle.setModColor1(paintType, 1, extra.pearlescentColor);
          vehicle.setExtraColours(extra.pearlescentColor, extra.wheelColor);
        });
        return;
      case META_KEYS.dashboardColor:
        this._applyIndex(state, key, cleared ? null : value, (index) => vehicle.setDashboardColor(index));
        return;
      case META_KEYS.interiorColor:
        this._applyIndex(state, key, cleared ? null : value, (index) => vehicle.setInteriorColor(index));
        return;
      case META_KEYS.indicatorMode: {
        const mode = cleared ? "off" : String(value);
        this._apply(state, key, mode, () =>
          vehicle.applyIndicatorLights(mode === "left" || mode === "hazard", mode === "right" || mode === "hazard"),
        );
        return;
      }
      case META_KEYS.pearlescentColor:
        this._applyStockable(
          state,
          key,
          value,
          () => vehicle.getExtraColours().pearlescentColor,
          (colour) => vehicle.setExtraColours(colour, vehicle.getExtraColours().wheelColor),
        );
        return;
      case META_KEYS.wheelColor:
        this._applyStockable(
          state,
          key,
          value,
          () => vehicle.getExtraColours().wheelColor,
          (colour) => vehicle.setExtraColours(vehicle.getExtraColours().pearlescentColor, colour),
        );
        return;
      default:
        return;
    }
  }

  // Mod types missing from the meta map go back to stock.
  private _applyMods(vehicle: VIMPVehicle, state: IAppliedTuning, value: unknown): void {
    if (!value || typeof value !== "object") return;
    const desired = new Map<number, number>();
    for (const [rawType, rawIndex] of Object.entries(value as Record<string, unknown>)) {
      const modType = Math.trunc(Number(rawType));
      const modIndex = Math.trunc(Number(rawIndex));
      if (Number.isFinite(modType) && Number.isFinite(modIndex)) desired.set(modType, modIndex);
    }
    for (const modType of state.mods.keys()) {
      if (!desired.has(modType)) desired.set(modType, STOCK_MOD_INDEX);
    }

    for (const [modType, modIndex] of desired) {
      if (state.mods.get(modType) === modIndex) continue;
      const applied = this._call(() => {
        if (modType >= TOGGLE_MOD_MIN && modType <= TOGGLE_MOD_MAX) {
          vehicle.toggleMod(modType, modIndex >= 0);
        } else {
          vehicle.setMod(modType, modIndex);
        }
      });
      if (applied) state.mods.set(modType, modIndex);
    }
  }

  // Numeric keys remember the game's own value before the first change and restore it when cleared.
  private _applyStockable(
    state: IAppliedTuning,
    key: TuningMetaKey,
    value: unknown,
    readCurrent: () => number,
    apply: (value: number) => void,
  ): void {
    if (value === undefined || value === null) {
      const stock = state.stock.get(key);
      if (stock !== undefined) this._reset(state, key, () => apply(stock));
      return;
    }

    const numeric = Math.trunc(Number(value));
    if (!Number.isFinite(numeric)) return;
    if (!state.stock.has(key)) state.stock.set(key, readCurrent());
    this._apply(state, key, String(numeric), () => apply(numeric));
  }

  // Index keys without a readable game value: a cleared key is only forgotten.
  private _applyIndex(state: IAppliedTuning, key: TuningMetaKey, value: unknown, apply: (value: number) => void): void {
    if (value === undefined || value === null) {
      state.values.delete(key);
      return;
    }
    const numeric = Math.trunc(Number(value));
    if (!Number.isFinite(numeric) || numeric < 0) return;
    this._apply(state, key, String(numeric), () => apply(numeric));
  }

  private _applyColor(state: IAppliedTuning, key: TuningMetaKey, value: unknown, apply: (color: IRGB) => void): void {
    const color = this._toColor(value);
    if (!color) return;
    this._apply(state, key, `${color.r},${color.g},${color.b}`, () => apply(color));
  }

  private _apply(state: IAppliedTuning, key: TuningMetaKey, signature: string, apply: () => void): void {
    if (state.values.get(key) === signature) return;
    if (this._call(apply)) state.values.set(key, signature);
  }

  private _reset(state: IAppliedTuning, key: TuningMetaKey, reset: () => void): void {
    if (!state.values.has(key)) return;
    if (this._call(reset)) state.values.delete(key);
  }

  private _setNeon(vehicle: VIMPVehicle, enabled: boolean): void {
    for (let side = 0; side < VEHICLE_NEON_SIDES; side += 1) vehicle.setNeonLightEnabled(side, enabled);
  }

  private _call(action: () => void): boolean {
    try {
      action();
      return true;
    } catch (error) {
      console.warn("[VIMPVehicleTuningSync] failed to apply vehicle tuning:", error);
      return false;
    }
  }

  // A fresh handle means the game entity was recreated, so everything is applied again.
  private _getState(vehicle: VIMPVehicle): IAppliedTuning | null {
    const remoteId = vehicle.remoteId;
    const handle = vehicle.handle;
    if (remoteId === null || handle === 0 || !vimp.natives.entity.doesEntityExist(handle)) return null;

    let state = this._applied.get(remoteId);
    if (!state || state.handle !== handle) {
      state = { handle, mods: new Map(), values: new Map(), stock: new Map() };
      this._applied.set(remoteId, state);
    }
    return state;
  }

  private _toColor(value: unknown): IRGB | null {
    if (!value || typeof value !== "object") return null;
    const source = value as Record<string, unknown>;
    const channel = (name: string): number | null => {
      const numeric = Number(source[name]);
      return Number.isFinite(numeric) ? Math.max(0, Math.min(255, Math.trunc(numeric))) : null;
    };
    const r = channel("r");
    const g = channel("g");
    const b = channel("b");
    return r === null || g === null || b === null ? null : { r, g, b };
  }
}
