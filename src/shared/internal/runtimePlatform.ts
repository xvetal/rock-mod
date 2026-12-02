export type RuntimePlatform = "RageMP" | "VIMP" | "RockSandbox";

/** The platform whose runtime globals are present, or `null` where none is recognised (alt:V, plain Node). */
export function detectRuntimePlatform(): RuntimePlatform | null {
  const scope = globalThis as Record<string, unknown>;
  if (scope["rockSandbox"] !== undefined) return "RockSandbox";
  if (scope["vimp"] !== undefined) return "VIMP";
  if (scope["mp"] !== undefined) return "RageMP";
  return null;
}

/** Returns the platform to start: the configured one after checking it against the runtime, or the detected one. */
export function resolveRuntimePlatform<T extends string>(
  side: "client" | "server",
  configured: T | undefined,
): T | RuntimePlatform {
  const detected = detectRuntimePlatform();
  if (configured === undefined) {
    if (detected === null) {
      throw new Error(`[rock-mod:${side}] Cannot detect the platform; pass \`multiplayer\` to RockMod.create`);
    }
    return detected;
  }
  if (configured !== "Mock" && detected !== null && detected !== configured) {
    throw new Error(
      `[rock-mod:${side}] The bundle is configured for ${configured}, but it runs on ${detected}; rebuild it for ${detected}`,
    );
  }
  return configured;
}
