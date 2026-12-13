/** Quiet window per method, so a route asked every frame logs a failing native once per window. */
export const ROUTE_NATIVE_WARN_INTERVAL_MS = 5000;

/** Warns with the method name and the error of a failed route native call, throttled per method. */
export function createRouteNativeWarning(
  prefix: string,
  intervalMs = ROUTE_NATIVE_WARN_INTERVAL_MS,
): (method: string, error: unknown) => void {
  const lastWarnAt = new Map<string, number>();
  return (method, error) => {
    const now = Date.now();
    const last = lastWarnAt.get(method);
    if (last !== undefined && now - last < intervalMs) return;
    lastWarnAt.set(method, now);
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[${prefix}] ${method}: route native call failed: ${reason}`);
  };
}
