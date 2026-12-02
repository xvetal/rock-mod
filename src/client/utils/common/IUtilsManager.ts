export interface IUtilsManager {
  hash(value: string): number;
  /** Platform script globals by name, for dev-time expression evaluation only. */
  getScriptScope(): Readonly<Record<string, unknown>>;
}
