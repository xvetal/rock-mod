import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common";
import { readRuntimeEntityPool } from "../../../shared/internal/runtimeEntityPool";

export class RageUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return mp.joaat(value);
  }

  public readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    const entities = readRuntimeEntityPool((mp as unknown as Record<string, unknown>)[pool]);
    return entities ? { runtime: "mp", entities } : null;
  }

  public isPedVisibleToPlayer(_playerId: number, _pedId: number): boolean {
    return true;
  }
}
