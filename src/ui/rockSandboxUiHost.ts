import { type RockSandboxUI } from "@rock-sandbox/types/ui";

/** The engine injects the host into game pages only. Do not declare a global for SDK consumers. */
export function getRockSandboxUiHost(): RockSandboxUI | undefined {
  return (globalThis as { rockSandboxUI?: RockSandboxUI }).rockSandboxUI;
}
