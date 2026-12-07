/** Vehicle state the RAGE server keeps in entity variables; streamed clients apply it. */
export const VEHICLE_STATE_META = {
  engineOn: "rockMod:engineOn",
  indicatorMode: "rockMod:indicatorMode",
  neonSides: "rockMod:neonSides",
  tyreSmokeColor: "rockMod:tyreSmokeColor",
  headlightColor: "rockMod:headlightColor",
  // RAGE only: the server cannot write these, streamed clients apply them.
  engineHealth: "rockMod:engineHealth",
  dirtLevel: "rockMod:dirtLevel",
  // Model extras set on the server: extra id → shown; streamed clients apply them.
  extras: "rockMod:extras",
} as const;

export type VehicleExtrasState = Readonly<Record<string, boolean>>;

export function readVehicleExtras(value: unknown): VehicleExtrasState {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as VehicleExtrasState) : {};
}

export function withVehicleExtra(value: unknown, extraId: number, enabled: boolean): VehicleExtrasState {
  return { ...readVehicleExtras(value), [String(Math.trunc(extraId))]: enabled };
}

export const VEHICLE_INDICATOR_MODES = ["off", "left", "right", "hazard"] as const;

/** VIMP indicator lamp mask per mode: 1 left, 2 right. */
export const VEHICLE_INDICATOR_LIGHTS = { off: 0, left: 1, right: 2, hazard: 3 } as const;

export function indicatorModeFromLights(lights: number): (typeof VEHICLE_INDICATOR_MODES)[number] {
  return VEHICLE_INDICATOR_MODES[lights & 3] ?? "off";
}

export const VEHICLE_NEON_SIDES = 4;
