import { RockMod } from "./RockMod";

export { RockMod };
export {
  RockSandboxPlayerPropsManager,
  type IRockSandboxPlayerProp,
} from "./entities/rock-sandbox/player/RockSandboxPlayerPropsManager";
export {
  IBaseObject as IRockModBaseObject,
  IBlip as IRockModBlip,
  IHandleBlip as IRockModHandleBlip,
  IColshape as IRockModColshape,
  IEntity as IRockModEntity,
  IMarker as IRockModMarker,
  IObject as IRockModObject,
  IPed as IRockModPed,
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
  type IClientPedCapabilities as IRockModClientPedCapabilities,
  type IClientInputCapabilities as IRockModClientInputCapabilities,
  type IClientBrowserCapabilities as IRockModClientBrowserCapabilities,
  type IClientNetCapabilities as IRockModClientNetCapabilities,
  type IClientGraphicsCapabilities as IRockModClientGraphicsCapabilities,
  type IClientEntityOverlayCapabilities as IRockModClientEntityOverlayCapabilities,
} from "./capabilities/ICapabilities";
export * from "./game";
export * from "./console";
export { type RuntimeEntityPoolName as RockModRuntimeEntityPoolName } from "../shared/internal/runtimeEntityPool";
