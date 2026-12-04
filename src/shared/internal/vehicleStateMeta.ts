/** Vehicle state the server keeps in stream-synced meta (VIMP) or entity variables (RAGE); clients apply it on stream-in. */
export const VEHICLE_STATE_META = {
  engineOn: "rockMod:engineOn",
  indicatorMode: "rockMod:indicatorMode",
  neonSides: "rockMod:neonSides",
  tyreSmokeColor: "rockMod:tyreSmokeColor",
  headlightColor: "rockMod:headlightColor",
  paintType: "rockMod:paintType",
  dashboardColor: "rockMod:dashboardColor",
  interiorColor: "rockMod:interiorColor",
  // RAGE only: the server cannot write these, streamed clients apply them.
  engineHealth: "rockMod:engineHealth",
  dirtLevel: "rockMod:dirtLevel",
} as const;

export const VEHICLE_INDICATOR_MODES = ["off", "left", "right", "hazard"] as const;

export const VEHICLE_NEON_SIDES = 4;
