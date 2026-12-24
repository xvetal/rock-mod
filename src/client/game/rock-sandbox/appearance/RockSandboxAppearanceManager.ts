import { type RockSandboxAppearanceSnapshot } from "@rock-sandbox/types/client";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";
import { getRockSandbox } from "../../../internal/getRockSandbox";

export type { RockSandboxAppearanceSnapshot };

/** Sandbox-only extension. Pack discovery and snapshot ownership stay in the native client. */
export class RockSandboxAppearanceManager {
  public getCatalog(): RockSandboxAppearanceSnapshot {
    const appearance = getRockSandbox()?.appearance;
    if (!appearance?.getCatalog) return rockSandboxNotImplemented("client", "RockSandboxAppearanceManager.getCatalog");
    return appearance.getCatalog();
  }
}
