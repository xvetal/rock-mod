import { type IRuntimeEntityPool, type RuntimeEntityPoolName } from "../../../shared/internal/runtimeEntityPool";

export { type IRuntimeEntityPool, type RuntimeEntityPoolName };

export interface IUtilsManager {
  hash(value: string): number;
  /** Raw platform entities of a pool, for diagnostics only; null when the platform has no such pool. */
  readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null;
  /** Whether the platform shows the ped to the player; true where peds are not scoped per player. */
  isPedVisibleToPlayer(playerId: number, pedId: number): boolean;
}
