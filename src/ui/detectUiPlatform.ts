import { getRockSandboxUiHost } from "./rockSandboxUiHost";
import { type IUiTransport } from "./types";

export type UiPlatform = "rock-sandbox" | "vimp" | "ragemp";

/** Platform of the current CEF page by its injected API; `null` outside the game (plain browser). */
export function detectUiPlatform(): UiPlatform | null {
  const page = globalThis as { vimp?: unknown; mp?: unknown };
  if (getRockSandboxUiHost()) return "rock-sandbox";
  if (page.vimp) return "vimp";
  if (page.mp) return "ragemp";
  return null;
}

/** Native counterpart of browser.emit; null when the page has no direct event transport. */
export function getUiTransport(): IUiTransport | null {
  const host = getRockSandboxUiHost();
  if (typeof host?.on !== "function" || typeof host.off !== "function" || typeof host.emitClient !== "function") {
    return null;
  }
  return host;
}
