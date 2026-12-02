import { type IUtilsManager } from "../common";

export class RageUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return mp.game.joaat(value);
  }

  /** `mp` is scoped to the package wrapper, so evaluated code cannot reach it as a global. */
  public getScriptScope(): Readonly<Record<string, unknown>> {
    return { mp };
  }
}
