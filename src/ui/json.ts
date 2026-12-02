/** Objects travel as JSON strings, as the game client expects for RPC arguments. */
export function serializeArgs(args: readonly unknown[]): unknown[] {
  return args.map((arg) => (typeof arg === "object" ? JSON.stringify(arg) : arg));
}

export function parseArg(value: unknown): unknown {
  if (!value || typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}
