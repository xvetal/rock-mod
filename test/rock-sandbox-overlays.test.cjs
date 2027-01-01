const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

const sandbox = loadClientModule(require.resolve("rock-mod/client")).then(({ RockMod }) =>
  RockMod.create({ multiplayer: "RockSandbox" }),
);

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
  const { game } = await sandbox;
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

test("world rendering delegates to the current screen without emulating a fade", async (t) => {
  const { game } = await sandbox;
  t.after(() => delete globalThis.rockSandbox);
  globalThis.rockSandbox = { screen: {} };
  assert.throws(() => game.camera.setWorldRenderingEnabled(false), /setWorldRenderingEnabled: not implemented/);
  const calls = [];
  const screen = {
    setWorldRenderingEnabled(enabled) {
      assert.equal(this, screen);
      calls.push(enabled);
    },
  };
  globalThis.rockSandbox.screen = screen;
  game.camera.setWorldRenderingEnabled(false);
  game.camera.setWorldRenderingEnabled(true);
  assert.deepEqual(calls, [false, true]);
});

test("studio isolation belongs to the scripted camera and requires native support", async (t) => {
  const { cameras } = await sandbox;
  t.after(() => delete globalThis.rockSandbox);
  const calls = [];
  const native = {
    setStudioSubject(id) {
      assert.equal(this, native);
      calls.push(id);
    },
  };
  globalThis.rockSandbox = { cameras: { getById: (id) => (id === 1 ? native : {}) } };
  const camera = cameras.getByID(1);
  camera.setStudioSubject(0x80000000);
  camera.setStudioSubject(null);
  assert.deepEqual(calls, [0x80000000, null]);
  assert.equal(cameras.getByID(2).setStudioSubject, undefined);
});

test("touch button visibility delegates to the current host without caching or coercion", async (t) => {
  const { game } = await sandbox;
  t.after(() => delete globalThis.rockSandbox);
  globalThis.rockSandbox = { ui: {} };
  assert.throws(
    () => game.ui.setTouchButtonVisible("all", false),
    /RockSandboxUiManager.setTouchButtonVisible: not implemented/,
  );
  const calls = [];
  const native = {
    setTouchButtonVisible(...args) {
      assert.equal(this, native);
      calls.push(args);
    },
  };
  globalThis.rockSandbox.ui = native;
  const changes = [
    ["all", false],
    ["fire", true],
    ["secondaryFire", false],
    ["secondaryFire", false],
    ["all", true],
  ];
  for (const [button, visible] of changes) assert.equal(game.ui.setTouchButtonVisible(button, visible), undefined);
  assert.deepEqual(calls, changes);
  const failure = new TypeError("invalid visibility");
  globalThis.rockSandbox.ui = {
    setTouchButtonVisible(button, visible) {
      assert.equal(button, "jump");
      assert.equal(visible, 0);
      throw failure;
    },
  };
  assert.throws(
    () => game.ui.setTouchButtonVisible("jump", 0),
    (error) => error === failure,
  );
});

test("native menu state is a live read, independent of permission and browser input", async (t) => {
  const { game } = await sandbox;
  t.after(() => delete globalThis.rockSandbox);
  const ui = {
    open: false,
    isPauseMenuOpen() {
      return this.open;
    },
    setPauseMenuEnabled(enabled) {
      assert.equal(enabled, true);
    },
  };
  globalThis.rockSandbox = { ui };
  game.ui.setPauseMenuActive(true);
  assert.equal(game.ui.isPauseMenuActive(), false);
  ui.open = true;
  assert.equal(game.ui.isPauseMenuActive(), true);
  const error = new Error("runtime closed");
  globalThis.rockSandbox.ui = {
    isPauseMenuOpen() {
      throw error;
    },
  };
  assert.throws(
    () => game.ui.isPauseMenuActive(),
    (caught) => caught === error,
  );
  globalThis.rockSandbox.ui = {};
  assert.throws(() => game.ui.isPauseMenuActive(), /RockSandboxUiManager.isPauseMenuActive: not implemented/);
});

test("custom nametags pass the original player and voice activity is a live native read", async (t) => {
  const { game, players } = await sandbox;
  t.after(() => delete globalThis.rockSandbox);
  const calls = [];
  const owner = { id: 1, isVoiceActive: true };
  const remote = { id: 42, isVoiceActive: false };
  const native = {
    configure: (config) => calls.push(config),
    set: (target, tag) => calls.push([target, tag]),
    clear: (target) => calls.push(target),
    clearAll: () => calls.push("all"),
    setEnabled: (enabled) => calls.push(enabled),
  };
  globalThis.rockSandbox = {
    players: { local: owner, getConnectedById: () => remote },
    nametags: native,
  };
  const other = players.getByID(42);
  assert.equal(players.getLocalPlayer().isVoiceActive, true);
  assert.equal(other.isVoiceActive, false);
  remote.isVoiceActive = true;
  assert.equal(other.isVoiceActive, true);
  const tags = game.nametags;
  const config = { mode: "custom", showPlayerId: false };
  const label = { text: "Mike" };
  tags.configure(config);
  tags.set(other, label);
  tags.clear(other);
  tags.clearAll();
  tags.setEnabled(false);
  assert.deepEqual(calls, [config, [remote, label], remote, "all", false]);
  assert.equal(calls[1][0], remote);
  assert.throws(() => tags.set({ id: 42 }, label), TypeError);
  const failure = new Error("no stream");
  native.set = () => {
    throw failure;
  };
  assert.throws(
    () => tags.set(other, label),
    (error) => error === failure,
  );
  delete remote.isVoiceActive;
  assert.throws(() => other.isVoiceActive, /isVoiceActive: not implemented/);
  globalThis.rockSandbox.nametags = {};
  assert.throws(() => tags.configure(config), /configure: not implemented/);
});

for (const [platform, path, name] of [
  ["RAGE:MP", "ragemp", "RageUiManager"],
  ["VIMP", "vimp", "VIMPUiManager"],
]) {
  test(`${platform} reads its native pause menu`, async (t) => {
    const { [name]: Manager } = await loadClientModule(require.resolve(`../dist/client/game/${path}/ui/${name}`));
    const hud = { isPauseMenuActive: () => true };
    const key = path === "ragemp" ? "mp" : "vimp";
    globalThis[key] = path === "ragemp" ? { game: { ui: hud } } : { natives: { hud } };
    t.after(() => delete globalThis[key]);
    assert.equal(new Manager().isPauseMenuActive(), true);
  });

  test(`${platform} rejects Sandbox overlays instead of changing its HUD or pause menu`, async () => {
    const { [name]: Manager } = await loadClientModule(require.resolve(`../dist/client/game/${path}/ui/${name}`));
    const ui = new Manager();
    assert.throws(() => ui.setOverlayVisible("all", false), {
      message: `[${platform}] game.ui.setOverlayVisible is not supported`,
    });
    assert.throws(() => ui.setTouchButtonVisible("secondaryFire", false), {
      message: `[${platform}] game.ui.setTouchButtonVisible is not supported`,
    });
    const cameraManager = name.replace("UiManager", "GameCameraManager");
    const { [cameraManager]: Camera } = await loadClientModule(
      require.resolve(`../dist/client/game/${path}/camera/${cameraManager}`),
    );
    assert.throws(() => new Camera().setWorldRenderingEnabled(false), {
      message: `[${platform}] game.camera.setWorldRenderingEnabled is not supported`,
    });
    const tagManager = name.replace("UiManager", "NametagsManager");
    const { [tagManager]: Tags } = await loadClientModule(
      require.resolve(`../dist/client/game/${path}/nametags/${tagManager}`),
    );
    for (const method of ["configure", "set", "clear", "clearAll"]) {
      assert.throws(() => new Tags()[method](), {
        message: `[${platform}] game.nametags.${method} is not supported`,
      });
    }
  });
}
