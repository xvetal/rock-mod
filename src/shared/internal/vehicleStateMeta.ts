/** Vehicle state the server keeps in entity variables (RAGE) or, on VIMP without vehicle tuning, stream-synced meta; clients apply it on stream-in. */
export const VEHICLE_STATE_META = {
  engineOn: "rockMod:engineOn",
  indicatorMode: "rockMod:indicatorMode",
  neonSides: "rockMod:neonSides",
  tyreSmokeColor: "rockMod:tyreSmokeColor",
  headlightColor: "rockMod:headlightColor",
  // TODO(remove): the next three are VIMP-only meta for servers without vehicle tuning; RAGE uses its own properties.
  paintType: "rockMod:paintType",
  dashboardColor: "rockMod:dashboardColor",
  interiorColor: "rockMod:interiorColor",
  // RAGE only: the server cannot write these, streamed clients apply them.
  engineHealth: "rockMod:engineHealth",
  dirtLevel: "rockMod:dirtLevel",
  // RAGE only: model extras set on the server (extra id → shown); streamed clients apply them.
  extras: "rockMod:extras",
  // RAGE only: door targets (door index → open); streamed clients apply them.
  doors: "rockMod:doors",
  // RAGE only: part damage (`IVehiclePartDamage`) and freeze; streamed clients apply and hold them.
  partDamage: "rockMod:partDamage",
  frozen: "rockMod:frozen",
} as const;

/** TODO(remove): tuning in stream-synced meta for VIMP servers and clients without vehicle tuning. */
export const VIMP_LEGACY_TUNING_META = {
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

export type VehicleExtrasState = Readonly<Record<string, boolean>>;

export function readVehicleExtras(value: unknown): VehicleExtrasState {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as VehicleExtrasState) : {};
}

export function withVehicleExtra(value: unknown, extraId: number, enabled: boolean): VehicleExtrasState {
  return { ...readVehicleExtras(value), [String(Math.trunc(extraId))]: enabled };
}

/** GTA door indices: 0-3 seats, 4 hood, 5 trunk, 6-7 extra rear doors. */
export const VEHICLE_DOOR_COUNT = 8;

export type VehicleDoorTargets = Readonly<Record<string, boolean>>;

export function isVehicleDoorIndex(door: number): boolean {
  return Number.isInteger(door) && door >= 0 && door < VEHICLE_DOOR_COUNT;
}

export function readVehicleDoors(value: unknown): VehicleDoorTargets {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as VehicleDoorTargets) : {};
}

/** `null` removes the door: the game decides it again. */
export function withVehicleDoor(value: unknown, door: number, open: boolean | null): VehicleDoorTargets {
  const doors: Record<string, boolean> = { ...readVehicleDoors(value) };
  if (open === null) delete doors[String(door)];
  else doors[String(door)] = open;
  return doors;
}

export const VEHICLE_INDICATOR_MODES = ["off", "left", "right", "hazard"] as const;

/** VIMP indicator lamp mask per mode: 1 left, 2 right. */
export const VEHICLE_INDICATOR_LIGHTS = { off: 0, left: 1, right: 2, hazard: 3 } as const;

export function indicatorModeFromLights(lights: number): (typeof VEHICLE_INDICATOR_MODES)[number] {
  return VEHICLE_INDICATOR_MODES[lights & 3] ?? "off";
}

export const VEHICLE_NEON_SIDES = 4;
