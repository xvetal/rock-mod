import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common/IUtilsManager";
import { getRockSandbox } from "../../internal/getRockSandbox";

export class RockSandboxUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return getRockSandbox().utils.hash(value);
  }

  public getScriptScope(): Readonly<Record<string, unknown>> {
    return { rockSandbox: getRockSandbox() };
  }

  public readRuntimeEntities(_pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    return null;
  }
}
