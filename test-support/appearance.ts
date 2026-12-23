import { RockSandboxAppearanceManager } from "rock-mod/client";
import type { IRockSandboxAppearanceCatalog } from "rock-mod/shared";

const snapshot = new RockSandboxAppearanceManager().getCatalog();
if (snapshot.status === "ready") {
  const catalog: IRockSandboxAppearanceCatalog = snapshot.catalog;
  const hair = catalog.models.mp_m_freemode_01.components[2][0];
  hair.tintableTextures?.includes(0);
  // @ts-expect-error a snapshot is deeply readonly
  hair.id = 1;
} else {
  // @ts-expect-error there is no catalog until the pack is ready
  snapshot.catalog.version;
}
