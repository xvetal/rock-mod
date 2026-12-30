import {
  RockMod,
  type INametagConfig,
  type RockSandboxOverlaySection,
  type RockSandboxTouchButton,
} from "rock-mod/client";

const camera = RockMod.instance.game.camera;
camera.setWorldRenderingEnabled(false);
// @ts-expect-error no numeric flags
camera.setWorldRenderingEnabled(0);
// @ts-expect-error not a toggle
camera.setWorldRenderingEnabled();

const ui = RockMod.instance.game.ui;
const menuOpen: boolean = ui.isPauseMenuActive();
void menuOpen;
// @ts-expect-error querying menu state cannot set it
ui.isPauseMenuActive(true);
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

const trigger: RockSandboxTouchButton = "secondaryFire";
const hidden: void = ui.setTouchButtonVisible(trigger, false);
void hidden;
ui.setTouchButtonVisible("all", true);
// @ts-expect-error pause permission is separate
ui.setTouchButtonVisible("menu", false);
// @ts-expect-error controls have case-sensitive names
ui.setTouchButtonVisible("secondaryfire", false);
// @ts-expect-error visibility must be a boolean
ui.setTouchButtonVisible("jump", 0);

const tags = RockMod.instance.game.nametags;
const config: INametagConfig = { mode: "custom", style: { background: true }, showHealth: false };
tags.configure(config);
const target = RockMod.instance.players.getByID(42);
// @ts-expect-error only the server can check authoritative line of sight
target.checkLineOfSight(target, 3);
const speaking: boolean = target.isVoiceActive;
tags.set(target, { text: "Mike", visible: speaking });
tags.clear(target);
tags.clearAll();
// @ts-expect-error labels bind a player, not a numeric ID
tags.set(42, { text: "Mike" });
// @ts-expect-error no arbitrary modes
tags.configure({ mode: "strictRP" });
// @ts-expect-error voice is a read-only observation
target.isVoiceActive = true;
