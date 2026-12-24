import type { RockSandboxAppearanceCatalog } from "@rock-sandbox/types/server";
import {
  RockSandboxAppearanceManager,
  type RockSandboxAppearanceSnapshot,
  type IRockSandboxAppearanceCatalog as ClientCatalog,
} from "rock-mod/client";
import type { IRockSandboxAppearanceCatalog, IRockSandboxDrawable } from "rock-mod/shared";

// The same helper must accept both a native client snapshot and a trusted offline export.
function getHair(catalog: IRockSandboxAppearanceCatalog): IRockSandboxDrawable {
  return catalog.models.mp_m_freemode_01.components[2][0];
}

declare const offline: RockSandboxAppearanceCatalog;
getHair(offline);
const snapshot: RockSandboxAppearanceSnapshot = new RockSandboxAppearanceManager().getCatalog();
if (snapshot.status === "ready") {
  const catalog: ClientCatalog = snapshot.catalog;
  const hair = getHair(catalog);
  hair.tintableTextures?.includes(0);
  // @ts-expect-error a snapshot is deeply readonly
  hair.id = 1;
} else {
  // @ts-expect-error there is no catalog until the pack is ready
  snapshot.catalog.version;
}
