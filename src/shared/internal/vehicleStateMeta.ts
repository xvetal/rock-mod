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
} as const;

export const VEHICLE_INDICATOR_MODES = ["off", "left", "right", "hazard"] as const;

/** VIMP indicator lamp mask per mode: 1 left, 2 right. */
export const VEHICLE_INDICATOR_LIGHTS = { off: 0, left: 1, right: 2, hazard: 3 } as const;

export function indicatorModeFromLights(lights: number): (typeof VEHICLE_INDICATOR_MODES)[number] {
  return VEHICLE_INDICATOR_MODES[lights & 3] ?? "off";
}

export const VEHICLE_NEON_SIDES = 4;
