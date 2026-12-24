const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the public game.ui API accepts only named Sandbox overlays and boolean visibility", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/client-overlays.ts"),
    ],
    { stdio: "inherit" },
  );
});

test("RockSandbox delegates every overlay change to the current native UI and preserves errors", async (t) => {
  const { RockMod } = await loadClientModule(require.resolve("rock-mod/client"));
  const { game } = await RockMod.create({ multiplayer: "RockSandbox" });
  t.after(() => delete globalThis.rockSandbox);
  globalThis.rockSandbox = { ui: {} };
  assert.throws(
    () => game.ui.setOverlayVisible("all", false),
    /RockSandboxUiManager.setOverlayVisible: not implemented/,
  );

  const calls = [];
  const native = {
    setOverlayVisible(...args) {
      assert.equal(this, native);
      calls.push(args);
    },
  };
  globalThis.rockSandbox = { ui: native };
  const changes = [
    ["all", false],
    ["panel", true],
    ["diagnostics", true],
    ["wardrobe", true],
    ["hints", false],
    ["hints", false],
  ];
  for (const [section, visible] of changes) assert.equal(game.ui.setOverlayVisible(section, visible), undefined);
  assert.deepEqual(calls, changes);

  const error = new TypeError("invalid native argument");
  globalThis.rockSandbox.ui = {
    setOverlayVisible(section, visible) {
      assert.equal(section, "panel");
      assert.equal(visible, 0);
      throw error;
    },
  };
  assert.throws(
    () => game.ui.setOverlayVisible("panel", 0),
    (caught) => caught === error,
  );
});

for (const [platform, path, name] of [
  ["RAGE:MP", "ragemp", "RageUiManager"],
  ["VIMP", "vimp", "VIMPUiManager"],
]) {
  test(`${platform} rejects Sandbox overlays instead of changing its HUD or pause menu`, async () => {
    const { [name]: Manager } = await loadClientModule(require.resolve(`../dist/client/game/${path}/ui/${name}`));
    const ui = new Manager();
    assert.throws(() => ui.setOverlayVisible("all", false), {
      message: `[${platform}] game.ui.setOverlayVisible is not supported`,
    });
  });
}
