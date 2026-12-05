import type { Vehicle as VimpVehicle } from "@vimp-mp/types/server";
import { type VehicleIndicatorMode } from "../../../../shared/common/vehicle-lights";
import { type IRGBA, RGBA } from "../../../../shared/common/utils";
import {
  VEHICLE_INDICATOR_MODES,
  VEHICLE_STATE_META,
  VIMP_LEGACY_TUNING_META,
} from "../../../../shared/internal/vehicleStateMeta";

/**
 * TODO(remove): tuning in stream-synced meta for VIMP servers without `vimp.supportsVehicleTuning`;
 * their clients apply it with `VIMPVehicleTuningSync`. Drop once every stand runs protocol 50.
 */
export class VIMPVehicleLegacyTuning {
  private readonly _mods = new Map<number, number>();

  private _customPrimaryColor = new RGBA(0, 0, 0);

  private _customSecondaryColor = new RGBA(0, 0, 0);

  public constructor(private readonly _vimpVehicle: VimpVehicle) {
    if (_vimpVehicle.getStreamSyncedMeta(VEHICLE_STATE_META.engineOn) !== _vimpVehicle.engineOn) {
      this._set(VEHICLE_STATE_META.engineOn, _vimpVehicle.engineOn);
    }
    this._customPrimaryColor = this._readColor(VIMP_LEGACY_TUNING_META.customPrimaryColor);
    this._customSecondaryColor = this._readColor(VIMP_LEGACY_TUNING_META.customSecondaryColor);

    const mods = _vimpVehicle.getStreamSyncedMeta<Record<string, unknown>>(VIMP_LEGACY_TUNING_META.mods);
    if (!mods || typeof mods !== "object") return;
    for (const [key, value] of Object.entries(mods)) {
      const modType = Number(key);
      const modIndex = Number(value);
      if (Number.isFinite(modType) && Number.isFinite(modIndex)) {
        this._mods.set(Math.trunc(modType), Math.trunc(modIndex));
      }
    }
  }

  public get indicatorMode(): VehicleIndicatorMode {
    const mode = this._vimpVehicle.getStreamSyncedMeta<VehicleIndicatorMode>(VEHICLE_STATE_META.indicatorMode);
    return mode !== undefined && VEHICLE_INDICATOR_MODES.includes(mode) ? mode : "off";
  }

  public get customPrimaryColor(): RGBA {
    return this._customPrimaryColor;
  }

  public get customSecondaryColor(): RGBA {
    return this._customSecondaryColor;
  }

  public setIndicatorMode(mode: VehicleIndicatorMode): void {
    this._set(VEHICLE_STATE_META.indicatorMode, mode === "off" ? null : mode);
  }

  public setEngineOn(value: boolean): void {
    this._set(VEHICLE_STATE_META.engineOn, value);
  }

  public clearCustomPrimaryColor(): void {
    this._customPrimaryColor = new RGBA(0, 0, 0);
    this._set(VIMP_LEGACY_TUNING_META.customPrimaryColor, null);
  }

  public clearCustomSecondaryColor(): void {
    this._customSecondaryColor = new RGBA(0, 0, 0);
    this._set(VIMP_LEGACY_TUNING_META.customSecondaryColor, null);
  }

  public setCustomPrimaryColor(value: IRGBA): void {
    this._customPrimaryColor = new RGBA(value.r, value.g, value.b, value.a);
    this._set(VIMP_LEGACY_TUNING_META.customPrimaryColor, this._customPrimaryColor);
  }

  public setCustomSecondaryColor(value: IRGBA): void {
    this._customSecondaryColor = new RGBA(value.r, value.g, value.b, value.a);
    this._set(VIMP_LEGACY_TUNING_META.customSecondaryColor, this._customSecondaryColor);
  }

  public setMod(modType: number, modIndex: number): void {
    this._mods.set(Math.trunc(modType), Math.trunc(modIndex));
    this._set(VIMP_LEGACY_TUNING_META.mods, Object.fromEntries(this._mods));
  }

  public getMod(modType: number): number {
    return this._mods.get(Math.trunc(modType)) ?? -1;
  }

  public setNeonEnabled(enabled: boolean): void {
    this._set(VEHICLE_STATE_META.neonSides, null);
    this._set(VIMP_LEGACY_TUNING_META.neonEnabled, enabled);
  }

  public setNeonSides(sides: readonly number[]): void {
    this._set(VIMP_LEGACY_TUNING_META.neonEnabled, null);
    this._set(
      VEHICLE_STATE_META.neonSides,
      sides.map((side) => Math.trunc(side)),
    );
  }

  public setNeonColor(r: number, g: number, b: number): void {
    this._set(VIMP_LEGACY_TUNING_META.neonColor, new RGBA(r, g, b));
  }

  public setTyreSmokeColor(r: number, g: number, b: number): void {
    this._set(VEHICLE_STATE_META.tyreSmokeColor, new RGBA(r, g, b));
  }

  public setIndex(
    key:
      | typeof VEHICLE_STATE_META.headlightColor
      | typeof VEHICLE_STATE_META.paintType
      | typeof VEHICLE_STATE_META.dashboardColor
      | typeof VEHICLE_STATE_META.interiorColor
      | typeof VIMP_LEGACY_TUNING_META.windowTint
      | typeof VIMP_LEGACY_TUNING_META.wheelType
      | typeof VIMP_LEGACY_TUNING_META.pearlescentColor
      | typeof VIMP_LEGACY_TUNING_META.wheelColor,
    value: number,
  ): void {
    this._set(key, Math.trunc(value));
  }

  private _readColor(key: string): RGBA {
    const value = this._vimpVehicle.getStreamSyncedMeta<Partial<IRGBA>>(key);
    if (!value || typeof value !== "object") {
      return new RGBA(0, 0, 0);
    }
    return new RGBA(Number(value.r) || 0, Number(value.g) || 0, Number(value.b) || 0, value.a);
  }

  private _set(key: string, value: unknown): void {
    // Meta is JSON-encoded, and RGBA keeps its channels in private fields behind getters.
    const serializable = value instanceof RGBA ? { r: value.r, g: value.g, b: value.b, a: value.a } : value;
    this._vimpVehicle.setStreamSyncedMeta(key, serializable);
  }
}
