import { RockMod } from "rock-mod/client";

const browser = RockMod.instance.game.browser;
browser.create("package://ui/menu.html");
browser.emit("menu:open");
const page = browser.createInstance("package://ui/hud.html");
page.emit("hud:update", { health: 80 }, false);
const permission: boolean | undefined = page.hudTouchEnabled;
void permission;
// @ts-expect-error a cross-platform handle may not support HUD touch
page.setHudTouchEnabled(true);
if (page.setInputEnabled && page.setHudTouchEnabled) {
  page.setInputEnabled(false);
  const result: void = page.setHudTouchEnabled(true);
  void result;
  // @ts-expect-error HUD permission requires a boolean
  page.setHudTouchEnabled(1);
}
// @ts-expect-error only the setter can change the permission
page.hudTouchEnabled = false;
// @ts-expect-error geometry belongs to the page transport
page.setHudTouchRegions([]);

// @ts-expect-error a primary page event needs a name
browser.emit();
// @ts-expect-error a page event name must be a string
page.emit(42);
