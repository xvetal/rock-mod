import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common";
import { readRuntimeEntityPool, withLocalPlayer } from "../../../shared/internal/runtimeEntityPool";

export class RageUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return mp.game.joaat(value);
  }

  /** `mp` is scoped to the package wrapper, so evaluated code cannot reach it as a global. */
  public getScriptScope(): Readonly<Record<string, unknown>> {
    return { mp };
  }

  public readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    const source = (mp as unknown as Record<string, unknown>)[pool];
    const entities = readRuntimeEntityPool(source);
    if (!entities) return null;
    return { runtime: "mp", entities: pool === "players" ? withLocalPlayer(source, entities) : entities };
  }
}
