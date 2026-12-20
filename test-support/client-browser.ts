import { RockMod } from "rock-mod/client";

const browser = RockMod.instance.game.browser;
browser.create("package://ui/menu.html");
browser.emit("menu:open");
const page = browser.createInstance("package://ui/hud.html");
page.emit("hud:update", { health: 80 }, false);

// @ts-expect-error a primary page event needs a name
browser.emit();
// @ts-expect-error a page event name must be a string
page.emit(42);
