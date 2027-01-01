const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { before, test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

let getUiTransport;
before(async () => {
  ({ getUiTransport } = await loadClientModule(require.resolve("rock-mod/ui")));
});

test("direct page events require a native transport, not just a recognized platform", (t) => {
  t.after(() => {
    delete globalThis.mp;
    delete globalThis.vimp;
    delete globalThis.rockSandboxUI;
  });
  assert.equal(getUiTransport(), null);
  globalThis.mp = { trigger() {} };
  globalThis.vimp = { emitClient() {} };
  assert.equal(getUiTransport(), null);
  globalThis.rockSandboxUI = { emitClient() {} };
  assert.equal(getUiTransport(), null);
});

test("the current page receives raw events without a handshake, RPC globals or argument conversion", (t) => {
  t.after(() => delete globalThis.rockSandboxUI);
  const sent = [];
  const received = [];
  const handlers = new Map();
  const failure = new Error("native queue full");
  globalThis.rockSandboxUI = {
    on(name, listener) {
      handlers.set(name, listener);
    },
    off(name, listener) {
      assert.equal(handlers.get(name), listener);
      handlers.delete(name);
    },
    emitClient(name, ...args) {
      assert.equal(this, globalThis.rockSandboxUI);
      if (name === "rejected") throw failure;
      sent.push([name, ...args]);
    },
  };
  const transport = getUiTransport();
  const listener = (...args) => received.push(args);
  transport.on("hud:update", listener);
  const data = { id: 7 };
  handlers.get("hud:update")(data, false, null);
  transport.off("hud:update", listener);
  assert.equal(handlers.size, 0);
  assert.deepEqual(received, [[data, false, null]]);
  assert.equal(received[0][0], data);

  transport.emitClient("ui:ready", null);
  transport.emitClient("hud:select", data, 0, "true");
  assert.deepEqual(sent, [
    ["ui:ready", null],
    ["hud:select", data, 0, "true"],
  ]);
  assert.equal(sent[1][1], data);
  assert.throws(
    () => transport.emitClient("rejected"),
    (error) => error === failure,
  );
  assert.equal(globalThis.__rockSandboxUiDispatch, undefined);
  assert.equal(globalThis.__receive_client_event, undefined);
  delete globalThis.rockSandboxUI;
  assert.equal(getUiTransport(), null);
});

test("HUD snapshots use the optional native transport and preserve layout readiness and errors", (t) => {
  t.after(() => delete globalThis.rockSandboxUI);
  const host = { on() {}, off() {}, emitClient: assert.fail };
  globalThis.rockSandboxUI = host;
  assert.equal(getUiTransport().setHudTouchRegions, undefined);
  const regions = Object.freeze([{ x: 94, y: 45, width: 48, height: 48 }]);
  const failure = new TypeError("invalid geometry");
  const snapshots = [];
  host.setHudTouchRegions = function publish(value) {
    assert.equal(this, host);
    if (!Array.isArray(value)) throw failure;
    snapshots.push(value);
    return snapshots.length > 1;
  };
  const transport = getUiTransport();
  assert.equal(transport.setHudTouchRegions(regions), false);
  assert.equal(transport.setHudTouchRegions(regions), true);
  assert.equal(transport.setHudTouchRegions([]), true);
  assert.equal(snapshots[0], regions);
  assert.deepEqual(snapshots, [regions, regions, []]);
  assert.throws(
    () => transport.setHudTouchRegions(null),
    (error) => error === failure,
  );
});

test("the public page transport types work without declaring a game global", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--module",
      "ESNext",
      "--moduleResolution",
      "Bundler",
      require.resolve("../test-support/ui-transport.ts"),
    ],
    { stdio: "inherit" },
  );
});
