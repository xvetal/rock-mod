import { RockMod, type RockSandboxOverlaySection } from "rock-mod/client";

const ui = RockMod.instance.game.ui;
const sections: RockSandboxOverlaySection[] = ["all", "panel", "diagnostics", "wardrobe", "hints"];
for (const section of sections) {
  const result: void = ui.setOverlayVisible(section, false);
  void result;
}
ui.setOverlayVisible("hints", true);
// @ts-expect-error the pause menu is not an overlay
ui.setOverlayVisible("pause", false);
// @ts-expect-error visibility is required
ui.setOverlayVisible("all");
// @ts-expect-error no numeric flags
ui.setOverlayVisible("panel", 0);
