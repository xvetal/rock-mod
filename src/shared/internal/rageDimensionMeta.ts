/** RAGE keeps a ped's dimension in one byte, so dimensions that hold peds are mapped onto byte slots. */
export const RAGE_DIMENSION_META = {
  /** Player variable with the dimension the mod asked for when it differs from the engine one. */
  logicalKey: "rockMod:dimension",
  /** Client asks for a byte slot before showing its own peds in the player's dimension. */
  pedSlotRequest: "rockMod:dimension:pedSlot",
  /** Dimensions below this value fit a ped as they are. */
  pedLimit: 256,
  firstSlot: 2,
  lastSlot: 254,
  /** Never given to players: client entities of another dimension are parked here. */
  parked: 255,
} as const;
