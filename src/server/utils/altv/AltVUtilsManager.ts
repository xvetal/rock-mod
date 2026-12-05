import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common";

export class AltVUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return AltVShared.hash(value);
  }

  public readRuntimeEntities(_pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    return null;
  }

  public isPedVisibleToPlayer(_playerId: number, _pedId: number): boolean {
    return true;
  }
}
