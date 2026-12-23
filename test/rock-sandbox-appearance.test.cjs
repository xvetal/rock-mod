const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the public client and shared catalog types agree", () => {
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
    ],
    { stdio: "inherit" },
  );
});

test("the appearance manager returns native snapshots and preserves errors without caching a host", async (t) => {
  const { RockSandboxAppearanceManager } = await loadClientModule(require.resolve("rock-mod/client"));
  const manager = new RockSandboxAppearanceManager();
  t.after(() => delete globalThis.rockSandbox);
  globalThis.rockSandbox = {};
  assert.throws(() => manager.getCatalog(), /RockSandboxAppearanceManager.getCatalog: not implemented/);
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
