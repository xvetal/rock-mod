import { type RockSandboxClient } from "@rock-sandbox/types/client";
import { type IRockSandboxAppearanceCatalog } from "../../../../shared/common/appearance";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";
import { getRockSandbox } from "../../../internal/getRockSandbox";

export type RockSandboxAppearanceSnapshot =
  | { readonly status: "loading" | "unavailable" | "error"; readonly catalog: null }
  | { readonly status: "ready"; readonly catalog: IRockSandboxAppearanceCatalog };

/** Sandbox-only extension. Pack discovery and snapshot ownership stay in the native client. */
export class RockSandboxAppearanceManager {
  public getCatalog(): RockSandboxAppearanceSnapshot {
    const host: RockSandboxClient & { readonly appearance?: RockSandboxAppearanceManager } = getRockSandbox();
    if (!host?.appearance) return rockSandboxNotImplemented("client", "RockSandboxAppearanceManager.getCatalog");
    return host.appearance.getCatalog();
  }
}
