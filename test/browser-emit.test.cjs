const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { before, test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

let browser;
before(async () => {
  const { RockMod } = await loadClientModule(require.resolve("../dist/client/index"));
  const client = await RockMod.create({ multiplayer: "RockSandbox" });
  browser = client.game.browser;
});

function useHost(t, create) {
  globalThis.rockSandbox = { browsers: { create } };
  t.after(() => {
    browser.destroy();
    delete globalThis.rockSandbox;
  });
}

test("emit targets the primary browser or one independent page without executing JavaScript", (t) => {
  const calls = [];
  useHost(t, (url) => ({
    emit(...args) {
      calls.push([url, ...args]);
    },
    executeJavaScript() {
      assert.fail("native events must not use executeJavaScript");
    },
    destroy() {
      calls.push([url, "destroy"]);
    },
  }));
  const page = browser.createInstance("package://ui/hud.html");
  const payload = { text: 'Привет "HUD"', slots: [1, null] };
  browser.emit("no-primary");
  browser.create("package://ui/menu.html");
  page.emit("hud:update", payload, false, 0);
  browser.emit("menu:open");
  browser.create("package://ui/login.html");
  browser.emit("login:show", payload);
  browser.destroy();
  browser.emit("no-primary");
  page.emit("hud:clear");
  assert.deepEqual(calls, [
    ["package://ui/hud.html", "hud:update", payload, false, 0],
    ["package://ui/menu.html", "menu:open"],
    ["package://ui/menu.html", "destroy"],
    ["package://ui/login.html", "login:show", payload],
    ["package://ui/login.html", "destroy"],
    ["package://ui/hud.html", "hud:clear"],
  ]);
  assert.equal(calls[0][2], payload);
  assert.equal(calls[3][2], payload);
});

test("HUD permission is per browser, reads live state and never toggles full input", (t) => {
  const failure = new TypeError("invalid native argument");
  const calls = [];
  const native = {
    hudTouchEnabled: false,
    setHudTouchEnabled(enabled) {
      assert.equal(this, native);
      if (typeof enabled !== "boolean") throw failure;
      calls.push(enabled);
      this.hudTouchEnabled = enabled;
    },
    setInputEnabled() {
      assert.fail("HUD permission must not change full input");
    },
  };
  useHost(t, (url) => (url.endsWith("hud.html") ? native : {}));
  const page = browser.createInstance("package://ui/hud.html");
  assert.equal(page.hudTouchEnabled, false);
  assert.equal(page.setHudTouchEnabled(true), undefined);
  assert.equal(page.hudTouchEnabled, true);
  native.hudTouchEnabled = false;
  assert.equal(page.hudTouchEnabled, false);
  page.setHudTouchEnabled(false);
  assert.deepEqual(calls, [true, false]);
  assert.throws(
    () => page.setHudTouchEnabled(1),
    (error) => error === failure,
  );
  const old = browser.createInstance("package://ui/old.html");
  assert.equal(old.setHudTouchEnabled, undefined);
  assert.equal(old.hudTouchEnabled, undefined);
});

test("native emit errors propagate unchanged, including validation on a retired handle", (t) => {
  const failure = new Error("native queue full");
  useHost(t, () => ({
    isAlive: true,
    emit(name) {
      if (!name) throw new TypeError("missing event name");
      if (this.isAlive) throw failure;
    },
    destroy() {
      this.isAlive = false;
    },
  }));
  const original = (error) => error === failure;
  browser.create("package://ui/index.html");
  assert.throws(() => browser.emit("menu:open"), original);
  const page = browser.createInstance("package://ui/hud.html");
  assert.throws(() => page.emit("hud:update"), original);
  page.destroy();
  page.emit("hud:update");
  assert.throws(() => page.emit(""), /missing event name/);
});

test("the public client types allow direct emit calls without a capability check", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/client-browser.ts"),
    ],
    { stdio: "inherit" },
  );
});

for (const [platform, globalName, factory, managerName, path] of [
  ["RAGE:MP", "mp", "new", "RageBrowserManager", "ragemp"],
  ["VIMP", "vimp", "create", "VIMPBrowserManager", "vimp"],
]) {
  test(`${platform} rejects native events on both the manager and individual pages`, async (t) => {
    const { [managerName]: Manager } = await loadClientModule(
      require.resolve(`../dist/client/game/${path}/browser/${managerName}`),
    );
    globalThis[globalName] = { browsers: { [factory]: () => ({ destroy() {} }) } };
    t.after(() => delete globalThis[globalName]);

    const manager = new Manager();
    const error = { message: `[${platform}] browser.emit is not supported` };
    assert.throws(() => manager.emit("menu:open"), error);
    manager.create("package://ui/menu.html");
    assert.throws(() => manager.emit("menu:open"), error);
    const page = manager.createInstance("package://ui/hud.html");
    assert.equal(page.setHudTouchEnabled, undefined);
    assert.equal(page.hudTouchEnabled, undefined);
    assert.throws(() => page.emit("hud:update", { health: 80 }), error);
  });
}
