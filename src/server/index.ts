export * from "./RockMod";
export type { IRockModWorldMap } from "../shared/common/world";
export { IRGBA as IRockModRGBA, RGBA as RockModRGBA } from "../shared/common/utils/color";
export {
  IVector2D as IRockModVector2D,
  IVector3D as IRockModVector3D,
  Vector2D as RockModVector2D,
  Vector3D as RockModVector3D,
} from "../shared/common/utils/math";
export { BaseObjectType as RockModBaseObjectType } from "../shared/entities/IBaseObject";
export {
  IBaseObject as IRockModBaseObject,
  IBlip as IRockModBlip,
  IColshape as IRockModColshape,
  IEntity as IRockModEntity,
  IMarker as IRockModMarker,
  IObject as IRockModObject,
  IPed as IRockModPed,
  IPlayer as IRockModPlayer,
  IVehicle as IRockModVehicle,
  IWorldObject as IRockModWorldObject,
} from "./entities";
export * from "./testing";
export type {
  IClothingVariation as IRockModClothingVariation,
  ICustomization as IRockModPlayerCustomization,
  IHeadBlend as IRockModHeadBlend,
  IHeadOverlay as IRockModHeadOverlay,
  IPlayerAppearance as IRockModPlayerAppearance,
  IPlayerAppearanceInput as IRockModPlayerAppearanceInput,
} from "./entities/common/player/IPlayerAppearance";
export { type IPlayerWeaponShot as IRockModPlayerWeaponShot } from "./net/common/events/types";
export { type IPlayerWeaponShotCheck as IRockModPlayerWeaponShotCheck } from "./net/common/events/types";
export { type IWeaponState as IRockModWeaponState } from "./entities/common/player/IPlayer";
export { type LineOfSightResult as RockModLineOfSightResult } from "./entities/common/player/IPlayer";
export { type ISafeMove as IRockModSafeMove } from "./entities/common/player/IPlayer";
export { type IPlayerConnection as IRockModPlayerConnection } from "./net/common/events/types";
export { type IPlayerQuitSnapshot as IRockModPlayerQuitSnapshot } from "./net/common/events/types";
export { type ClientEmitResult as RockModClientEmitResult } from "./net/common/events/types";

export { type IPlayerDamageContext as IRockModPlayerDamageContext } from "./net/common/events/types";
export { type IWeaponDamageProfile as IRockModWeaponDamageProfile } from "./entities/common/player/IPlayer";
export {
  type IServerCapabilities as IRockModServerCapabilities,
  type IServerCombatCapabilities as IRockModServerCombatCapabilities,
} from "./capabilities/ICapabilities";
export {
  type IPlayerDamageRequest as IRockModPlayerDamageRequest,
  type PlayerDamageCause as RockModPlayerDamageCause,
} from "./net/common/events/types";
export { type RuntimeEntityPoolName as RockModRuntimeEntityPoolName } from "../shared/internal/runtimeEntityPool";
