/// <reference types="@vimp-mp/types/client" />

import { type IRGB } from "@shared/common/utils";
import { readVimpVehicleColor } from "../../../../shared/internal/vimpVehicleColor";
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
} as const;

type TuningMetaKey = (typeof META_KEYS)[keyof typeof META_KEYS];

// Wheel type must precede the mods: changing it resets the wheel mods.
const APPLY_ORDER: readonly TuningMetaKey[] = [
  META_KEYS.wheelType,
  META_KEYS.mods,
  META_KEYS.windowTint,
  META_KEYS.customPrimaryColor,
  META_KEYS.customSecondaryColor,
  META_KEYS.neonColor,
  META_KEYS.neonEnabled,
  META_KEYS.pearlescentColor,
  META_KEYS.wheelColor,
];

const TUNING_META_KEYS = new Set<string>(APPLY_ORDER);

const WHEEL_MOD_TYPES = [23, 24];

const TOGGLE_MOD_MIN = 17;

const TOGGLE_MOD_MAX = 22;

const STOCK_MOD_INDEX = -1;

const NEON_SIDES = 4;

interface IAppliedTuning {
  readonly handle: number;
  readonly mods: Map<number, number>;
  readonly values: Map<TuningMetaKey, string>;
  readonly stock: Map<TuningMetaKey, number>;
  stockNeon?: IRGB;
}

/** Applies tuning that the server keeps in `rockMod:*` stream-synced meta to streamed vehicles. */
export class VIMPVehicleTuningSync {
  private readonly _applied = new WeakMap<VIMPVehicle, IAppliedTuning>();

  public constructor(private readonly _findByRemoteId: (remoteId: number) => VIMPVehicle | null) {
    vimp.on("streamSyncedMetaChange", (payload) => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Vehicle || !TUNING_META_KEYS.has(payload.key)) return;
      const vehicle = this._findByRemoteId(payload.entityId);
      if (vehicle) this._sync(vehicle, payload.key as TuningMetaKey, payload.newValue);
    });
  }

  public applyAll(vehicle: VIMPVehicle): void {
    this._sync(vehicle);
  }

  public forget(vehicle: VIMPVehicle): void {
    this._applied.delete(vehicle);
  }

  public getAppliedPearlescentColor(vehicle: VIMPVehicle): number | undefined {
    const state = this._applied.get(vehicle);
    if (!state || state.handle !== vehicle.handle) return undefined;
    const colour = state.values.get(META_KEYS.pearlescentColor);
    return colour === undefined ? undefined : Number(colour);
  }

  private _sync(vehicle: VIMPVehicle, changed?: TuningMetaKey, value?: unknown): void {
    if (vehicle.remoteId === null) return;
    const handle = vehicle.handle;
    if (!handle || !vimp.natives.entity.doesEntityExist(handle)) return;
    let state = this._applied.get(vehicle);
    if (state?.handle === handle && changed) {
      this._applyKey(vehicle, state, changed, value);
      return;
    }
    if (state?.handle !== handle) {
      state = { handle, mods: new Map(), values: new Map(), stock: new Map() };
      this._applied.set(vehicle, state);
    }
    for (const key of APPLY_ORDER) {
      this._applyKey(vehicle, state, key, key === changed ? value : vehicle.getSyncedMeta(key));
    }
  }

  private _applyKey(vehicle: VIMPVehicle, state: IAppliedTuning, key: TuningMetaKey, value: unknown): void {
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
          const stock = state.stockNeon;
          if (stock)
            this._reset(state, key, () => {
              vehicle.setNeonLightsColour(stock);
              delete state.stockNeon;
            });
        } else {
          this._applyColor(state, key, value, (color) => {
            const stock = state.stockNeon ?? vimp.natives.vehicle.getVehicleNeonColour(state.handle);
            vehicle.setNeonLightsColour(color);
            state.stockNeon = stock;
          });
        }
        return;
      case META_KEYS.neonEnabled:
        if (cleared) {
          this._reset(state, key, () => this._setNeon(vehicle, false));
        } else {
          this._apply(state, key, String(Boolean(value)), () => this._setNeon(vehicle, Boolean(value)));
        }
        return;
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
      if (stock !== undefined)
        this._reset(state, key, () => {
          apply(stock);
          state.stock.delete(key);
        });
      return;
    }

    const numeric = Math.trunc(Number(value));
    if (!Number.isFinite(numeric)) return;
    this._apply(state, key, String(numeric), () => {
      const stock = state.stock.get(key) ?? readCurrent();
      apply(numeric);
      state.stock.set(key, stock);
    });
  }

  private _applyColor(state: IAppliedTuning, key: TuningMetaKey, value: unknown, apply: (color: IRGB) => void): void {
    const color = readVimpVehicleColor(value);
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
    for (let side = 0; side < NEON_SIDES; side += 1) vehicle.setNeonLightEnabled(side, enabled);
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
}
