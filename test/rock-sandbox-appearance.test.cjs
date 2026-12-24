const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the public client catalog and server appearance declarations compile", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/appearance.ts"),
      require.resolve("../test-support/server-appearance.ts"),
    ],
    { stdio: "inherit" },
  );
});

test("RockSandbox delegates all server appearance commands and reads live snapshots", async (t) => {
  const { RockMod } = require("rock-mod");
  const calls = [];
  const blend = { shape: [0, 1, 2], skin: [2, 1, 0], shapeMix: 0.5, skinMix: 0.75, thirdMix: 0 };
  const input = { model: "mp_f_freemode_01", headBlend: blend };
  const edits = [
    ["setAppearance", input],
    ["setCustomization", { gender: false, faceFeatures: Array(20).fill(0) }],
    ["setHeadBlendData", blend],
    ["setFaceFeature", 0, -0.75],
    ["setHeadOverlay", 1, 2, 0.5, 3, 4],
    ["setHeadOverlayColor", 2, 1, 4, 5],
    ["setEyeColor", 31],
    ["setHairColor", 12, 14],
    ["clearHairColor"],
    ["setClothes", 2, 7, 0, 1],
    ["setProp", 1, 3, 0],
    ["clearProp", 1],
    ["setDecoration", "collection", "overlay"],
    ["removeDecoration", "collection", "overlay"],
    ["clearDecorations"],
    ["resetAppearance"],
  ];
  let snapshot = Object.freeze({ ...input, eyeColor: null });
  const native = {
    id: 8,
    getAppearance() {
      assert.equal(this, native);
      return snapshot;
    },
  };
  for (const [member] of edits) {
    native[member] = function (...args) {
      assert.equal(this, native);
      calls.push([member, ...args]);
    };
  }
  globalThis.rockSandbox = { players: { getById: () => native } };
  t.after(() => delete globalThis.rockSandbox);
  const rock = await RockMod.create({ multiplayer: "RockSandbox" });
  const player = rock.players.getByID(native.id);
  for (const [member, ...args] of edits) assert.equal(player[member](...args), undefined);
  assert.deepEqual(calls, edits);
  assert.equal(calls[0][1], input);
  assert.equal(player.getAppearance(), snapshot);
  assert.equal(player.eyeColor, 255);
  snapshot = Object.freeze({ ...input, eyeColor: 0 });
  assert.equal(player.eyeColor, 0);
  assert.equal(player.getAppearance(), snapshot);
  const failure = new Error("native command queue is full");
  native.setAppearance = () => {
    throw failure;
  };
  assert.throws(
    () => player.setAppearance(input),
    (error) => error === failure,
  );
  delete native.getAppearance;
  assert.throws(() => player.getAppearance(), /RockSandboxPlayer.getAppearance: not implemented/);
});

test("the appearance manager returns native snapshots and preserves errors without caching a host", async (t) => {
  const { RockSandboxAppearanceManager } = await loadClientModule(require.resolve("rock-mod/client"));
  const manager = new RockSandboxAppearanceManager();
  t.after(() => delete globalThis.rockSandbox);
  for (const host of [{}, { appearance: {} }]) {
    globalThis.rockSandbox = host;
    assert.throws(() => manager.getCatalog(), /RockSandboxAppearanceManager.getCatalog: not implemented/);
  }
  for (const status of ["loading", "unavailable", "error", "ready"]) {
    const snapshot = Object.freeze({ status, catalog: status === "ready" ? { format: 1 } : null });
    globalThis.rockSandbox = { appearance: { getCatalog: () => snapshot } };
    assert.equal(manager.getCatalog(), snapshot);
  }
  const failure = new Error("native failure");
  globalThis.rockSandbox.appearance.getCatalog = () => {
    throw failure;
  };
  assert.throws(
    () => manager.getCatalog(),
    (error) => error === failure,
  );
});
