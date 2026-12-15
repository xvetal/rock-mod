export * from "./RockMod";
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
export { type IPlayerWeaponShot as IRockModPlayerWeaponShot } from "./net/common/events/types";
export { type IPlayerWeaponShotCheck as IRockModPlayerWeaponShotCheck } from "./net/common/events/types";
export { type IPlayerWeaponClip as IRockModPlayerWeaponClip } from "./net/common/events/types";
export { type IWeaponState as IRockModWeaponState } from "./entities/common/player/IPlayer";
export { type IPlayerQuitSnapshot as IRockModPlayerQuitSnapshot } from "./net/common/events/types";
export { type ClientEmitResult as RockModClientEmitResult } from "./net/common/events/types";
export {
  type PlayerAnimationEndReason as RockModPlayerAnimationEndReason,
  type PlayerAnimationKind as RockModPlayerAnimationKind,
  type PlayerDetachReason as RockModPlayerDetachReason,
} from "./net/common/events/types";
export {
  type VehicleHitchKind as RockModVehicleHitchKind,
  type VehicleTrailerDetachReason as RockModVehicleTrailerDetachReason,
} from "../shared/internal/vehicleTrailerMeta";
export { type IVehicleHitch as IRockModVehicleHitch } from "./entities/common/vehicle/IVehicle";
export { type IPlayerAttachOptions as IRockModPlayerAttachOptions } from "./entities/common/player/IPlayer";
export { type IPlayerAppearanceChange as IRockModPlayerAppearanceChange } from "./entities/common/player/IPlayer";

export { type IPlayerDamageContext as IRockModPlayerDamageContext } from "./net/common/events/types";
export { type IWeaponDamageProfile as IRockModWeaponDamageProfile } from "./entities/common/player/IPlayer";
export {
  type IServerCapabilities as IRockModServerCapabilities,
  type IServerCombatCapabilities as IRockModServerCombatCapabilities,
  type IServerPedCapabilities as IRockModServerPedCapabilities,
  type IServerVehicleCapabilities as IRockModServerVehicleCapabilities,
} from "./capabilities/ICapabilities";
export {
  type IVehiclePartDamage as IRockModVehiclePartDamage,
  type VehicleTyreState as RockModVehicleTyreState,
} from "../shared/common/vehicle-part-damage";
export {
  type IPlayerDamageRequest as IRockModPlayerDamageRequest,
  type PlayerDamageCause as RockModPlayerDamageCause,
} from "./net/common/events/types";
export { type IServerCommands as IRockModServerCommands } from "./commands";
export { type RuntimeEntityPoolName as RockModRuntimeEntityPoolName } from "../shared/internal/runtimeEntityPool";
export {
  type AttachmentParent as RockModAttachmentParent,
  type IAttachmentsSync as IRockModAttachmentsSync,
  type ISyncManager as IRockModSyncManager,
  type SyncResult as RockModSyncResult,
} from "./sync";
export {
  type AttachmentBone as RockModAttachmentBone,
  type IAttachmentData as IRockModAttachmentData,
  type IAttachmentVector as IRockModAttachmentVector,
  ATTACHMENTS_MAX_ITEMS as ROCK_MOD_ATTACHMENTS_MAX_ITEMS,
} from "../shared/sync/attachments";
export {
  type ISyncSupportEntry as IRockModSyncSupportEntry,
  type SyncEntityKind as RockModSyncEntityKind,
  type SyncFeature as RockModSyncFeature,
  type SyncMode as RockModSyncMode,
  type SyncPlatform as RockModSyncPlatform,
  type SyncVerified as RockModSyncVerified,
  SYNC_SUPPORT as ROCK_MOD_SYNC_SUPPORT,
} from "../shared/sync/support";
export {
  type IWorldEffect as IRockModWorldEffect,
  type IWorldEffectTarget as IRockModWorldEffectTarget,
  type IWorldExplosionOptions as IRockModWorldExplosionOptions,
  type IWorldFireOptions as IRockModWorldFireOptions,
  type IWorldParticleOptions as IRockModWorldParticleOptions,
  type IWorldPoint as IRockModWorldPoint,
} from "./world";
