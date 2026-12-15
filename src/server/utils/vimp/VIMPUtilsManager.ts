import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common";
import { readRuntimeEntityPool } from "../../../shared/internal/runtimeEntityPool";

export class VIMPUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return vimp.hash(value);
  }

  public readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    const entities = readRuntimeEntityPool((vimp as unknown as Record<string, unknown>)[pool]);
    return entities ? { runtime: "vimp", entities } : null;
  }

  public isPedVisibleToPlayer(playerId: number, pedId: number): boolean {
    return vimp.peds.isVisibleToPlayer(playerId, pedId);
  }
}
