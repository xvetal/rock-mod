/// <reference types="@vimp-mp/types/client" />

import { type IRGB } from "@shared/common/utils";
import { type VIMPVehicle } from "./VIMPVehicle";

const VEHICLE_ENTITY_TYPE = 1;

const META_KEYS = {
  wheelType: "rockMod:wheelType",
  mods: "rockMod:vehicleMods",
  windowTint: "rockMod:windowTint",
  customPrimaryColor: "rockMod:customPrimaryColor",
  customSecondaryColor: "rockMod:customSecondaryColor",
  neonEnabled: "rockMod:neonEnabled",
  neonColor: "rockMod:neonColor",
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
];

const TUNING_META_KEYS = new Set<string>(APPLY_ORDER);

const WHEEL_MOD_TYPES = [23, 24];

const TOGGLE_MOD_MIN = 17;

const TOGGLE_MOD_MAX = 22;

const NEON_SIDES = 4;

interface IAppliedTuning {
  handle: number;
  readonly mods: Map<number, number>;
  readonly values: Map<TuningMetaKey, string>;
}

interface IStreamSyncedMetaChange {
  entityType: number;
  entityId: number;
  key: string;
  newValue: unknown;
}

interface IVIMPMetaEventsApi {
  on(event: "streamSyncedMetaChange", callback: (payload: IStreamSyncedMetaChange) => void): void;
}

/** Applies tuning that the server keeps in `rockMod:*` stream-synced meta to streamed vehicles. */
export class VIMPVehicleTuningSync {
  private readonly _applied = new Map<number, IAppliedTuning>();

  public constructor(private readonly _findByRemoteId: (remoteId: number) => VIMPVehicle | null) {
    (vimp as unknown as IVIMPMetaEventsApi).on("streamSyncedMetaChange", (payload) => {
      if (payload?.entityType !== VEHICLE_ENTITY_TYPE || !TUNING_META_KEYS.has(payload.key)) return;
      const vehicle = this._findByRemoteId(payload.entityId);
      if (vehicle) this._applyKey(vehicle, payload.key as TuningMetaKey, payload.newValue);
    });
  }

  public applyAll(vehicle: VIMPVehicle): void {
    if (vehicle.remoteId === null) return;
    for (const key of APPLY_ORDER) {
      this._applyKey(vehicle, key, this._readMeta(vehicle.remoteId, key));
    }
  }

  public forget(vehicle: VIMPVehicle): void {
    if (vehicle.remoteId !== null) this._applied.delete(vehicle.remoteId);
  }

  private _applyKey(vehicle: VIMPVehicle, key: TuningMetaKey, value: unknown): void {
    const state = this._getState(vehicle);
    if (!state || value === undefined || value === null) return;

    switch (key) {
      case META_KEYS.mods:
        this._applyMods(vehicle, state, value);
        return;
      case META_KEYS.wheelType:
        this._applyNumber(state, key, value, (wheelType) => {
          vehicle.setWheelType(wheelType);
          for (const modType of WHEEL_MOD_TYPES) state.mods.delete(modType);
          this._applyMods(vehicle, state, this._readMeta(vehicle.remoteId as number, META_KEYS.mods));
        });
        return;
      case META_KEYS.windowTint:
        this._applyNumber(state, key, value, (tint) => vehicle.setWindowTint(tint));
        return;
      case META_KEYS.customPrimaryColor:
        this._applyColor(state, key, value, (color) => vehicle.setCustomPrimaryColour(color));
        return;
      case META_KEYS.customSecondaryColor:
        this._applyColor(state, key, value, (color) => vehicle.setCustomSecondaryColour(color));
        return;
      case META_KEYS.neonColor:
        this._applyColor(state, key, value, (color) => vehicle.setNeonLightsColour(color));
        return;
      case META_KEYS.neonEnabled:
        this._applyValue(state, key, String(Boolean(value)), () => {
          for (let side = 0; side < NEON_SIDES; side += 1) vehicle.setNeonLightEnabled(side, Boolean(value));
        });
        return;
      default:
        return;
    }
  }

  private _applyMods(vehicle: VIMPVehicle, state: IAppliedTuning, value: unknown): void {
    if (!value || typeof value !== "object") return;
    for (const [rawType, rawIndex] of Object.entries(value as Record<string, unknown>)) {
      const modType = Math.trunc(Number(rawType));
      const modIndex = Math.trunc(Number(rawIndex));
      if (!Number.isFinite(modType) || !Number.isFinite(modIndex) || state.mods.get(modType) === modIndex) continue;

      if (modType >= TOGGLE_MOD_MIN && modType <= TOGGLE_MOD_MAX) {
        vehicle.toggleMod(modType, modIndex >= 0);
      } else {
        vehicle.setMod(modType, modIndex);
      }
      state.mods.set(modType, modIndex);
    }
  }

  private _applyNumber(
    state: IAppliedTuning,
    key: TuningMetaKey,
    value: unknown,
    apply: (value: number) => void,
  ): void {
    const numeric = Math.trunc(Number(value));
    if (!Number.isFinite(numeric)) return;
    this._applyValue(state, key, String(numeric), () => apply(numeric));
  }

  private _applyColor(state: IAppliedTuning, key: TuningMetaKey, value: unknown, apply: (color: IRGB) => void): void {
    const color = this._toColor(value);
    if (!color) return;
    this._applyValue(state, key, `${color.r},${color.g},${color.b}`, () => apply(color));
  }

  private _applyValue(state: IAppliedTuning, key: TuningMetaKey, signature: string, apply: () => void): void {
    if (state.values.get(key) === signature) return;
    apply();
    state.values.set(key, signature);
  }

  // A fresh handle means the game entity was recreated, so everything is applied again.
  private _getState(vehicle: VIMPVehicle): IAppliedTuning | null {
    const remoteId = vehicle.remoteId;
    const handle = vehicle.handle;
    if (remoteId === null || handle === 0) return null;

    let state = this._applied.get(remoteId);
    if (!state || state.handle !== handle) {
      state = { handle, mods: new Map(), values: new Map() };
      this._applied.set(remoteId, state);
    }
    return state;
  }

  private _readMeta(remoteId: number, key: string): unknown {
    return vimp.entities.getStreamSyncedMeta(VEHICLE_ENTITY_TYPE, remoteId, key);
  }

  // The server may serialize colours as `{ r, g, b }` or with underscored private fields.
  private _toColor(value: unknown): IRGB | null {
    if (!value || typeof value !== "object") return null;
    const source = value as Record<string, unknown>;
    const channel = (name: string): number | null => {
      const numeric = Number(source[name] ?? source[`_${name}`]);
      return Number.isFinite(numeric) ? Math.max(0, Math.min(255, Math.trunc(numeric))) : null;
    };
    const r = channel("r");
    const g = channel("g");
    const b = channel("b");
    return r === null || g === null || b === null ? null : { r, g, b };
  }
}
