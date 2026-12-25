const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the public client shutdown API accepts native sync and async cleanup handlers", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/client-lifecycle.ts"),
    ],
    { stdio: "inherit" },
  );
});

test("client shutdown needs native support and forwards the original handlers and promises", async (t) => {
  const { RockMod } = await loadClientModule(require.resolve("rock-mod/client"));
  const client = await RockMod.create({ multiplayer: "RockSandbox" });
  t.after(() => delete globalThis.rockSandbox);
  const handlers = [];
  globalThis.rockSandbox = { on: () => assert.fail("arbitrary event registration is not a capability check") };
  assert.equal(
    client.onStopping(() => {}),
    false,
  );

  globalThis.rockSandbox.onStopping = function (handler) {
    assert.equal(this, globalThis.rockSandbox);
    handlers.push(handler);
  };
  const pending = Promise.resolve();
  const first = () => pending;
  const second = () => {};
  assert.equal(client.onStopping(first), true);
  assert.equal(client.onStopping(second), true);
  assert.deepEqual(handlers, [first, second]);
  assert.equal(handlers[0](), pending);

  const error = new Error("registration refused");
  globalThis.rockSandbox.onStopping = () => {
    throw error;
  };
  assert.throws(
    () => client.onStopping(first),
    (caught) => caught === error,
  );
});
