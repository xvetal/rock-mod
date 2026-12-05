import { type IRuntimeEntityPool, type RuntimeEntityPoolName } from "../../../shared/internal/runtimeEntityPool";

export { type IRuntimeEntityPool, type RuntimeEntityPoolName };

export interface IUtilsManager {
  hash(value: string): number;
  /** Platform script globals by name, for dev-time expression evaluation only. */
  getScriptScope(): Readonly<Record<string, unknown>>;
  /** Raw platform entities of a pool, for diagnostics only; null when the platform has no such pool. */
  readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null;
}
