import { RockMod } from "./RockMod";

export { RockMod };
export type { IRockModWorldMap } from "../shared/common/world";
export { type ClientStoppingHandler } from "./factories/common/IManagersFactory";
export {
  RockSandboxAppearanceManager,
  type RockSandboxAppearanceSnapshot,
} from "./game/rock-sandbox/appearance/RockSandboxAppearanceManager";
export { type IRockSandboxAppearanceCatalog, type IRockSandboxDrawable } from "../shared/common/appearance";
export {
  RockSandboxPlayerPropsManager,
  type IRockSandboxPlayerProp,
} from "./entities/rock-sandbox/player/RockSandboxPlayerPropsManager";
export {
  type AppearanceStatus as RockModAppearanceStatus,
  type IAppearanceState as IRockModAppearanceState,
  type IAppearanceReadiness as IRockModAppearanceReadiness,
  IBaseObject as IRockModBaseObject,
  IBlip as IRockModBlip,
  IColshape as IRockModColshape,
  IEntity as IRockModEntity,
  IMarker as IRockModMarker,
  IObject as IRockModObject,
  IPed as IRockModPed,
  type IPedPortraitOptions as IRockModPedPortraitOptions,
  type IPedPortraitJob as IRockModPedPortraitJob,
  IPlayer as IRockModPlayer,
  IVehicle as IRockModVehicle,
  IWorldObject as IRockModWorldObject,
  ICamera as IRockModCamera,
} from "./entities";
export { type IOutgoingDamageEvent as IRockModOutgoingDamageEvent } from "./net/common/events/types";
export { type IIncomingDamageEvent as IRockModIncomingDamageEvent } from "./net/common/events/types";
export {
  type IClientCapabilities as IRockModClientCapabilities,
  type IClientCombatCapabilities as IRockModClientCombatCapabilities,
  type IClientNetCapabilities as IRockModClientNetCapabilities,
  type IClientGraphicsCapabilities as IRockModClientGraphicsCapabilities,
  type IClientEntityOverlayCapabilities as IRockModClientEntityOverlayCapabilities,
} from "./capabilities/ICapabilities";
export * from "./game";
export * from "./console";
export { type RuntimeEntityPoolName as RockModRuntimeEntityPoolName } from "../shared/internal/runtimeEntityPool";
