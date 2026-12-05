import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common/IUtilsManager";
import { rockSandboxNotImplemented } from "../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxUtilsManager implements IUtilsManager {
  public hash(_value: string): number {
    return rockSandboxNotImplemented("server", "RockSandboxUtilsManager.hash");
  }

  public readRuntimeEntities(_pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    return null;
  }

  public isPedVisibleToPlayer(_playerId: number, _pedId: number): boolean {
    return true;
  }
}
