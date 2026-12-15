export type UiPlatform = "rock-sandbox" | "vimp" | "ragemp";

/** Platform of the current CEF page by its injected API; `null` outside the game (plain browser). */
export function detectUiPlatform(): UiPlatform | null {
  const page = globalThis as { rockSandboxUI?: unknown; vimp?: unknown; mp?: unknown };
  if (page.rockSandboxUI) return "rock-sandbox";
  if (page.vimp) return "vimp";
  if (page.mp) return "ragemp";
  return null;
}
