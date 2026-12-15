const assert = require("node:assert/strict");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");
const { RockMod } = require("../dist/server/RockMod");
const { VIMPEventsManager } = require("../dist/server/net/vimp/events/VIMPEventsManager");
const { VIMPPlayer } = require("../dist/server/entities/vimp/player/VIMPPlayer");

function useVimp(t, platform) {
  const previous = global.vimp;
  global.vimp = platform;
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
}

test("VIMP returns send acceptance through the player and warns once per refused event", (t) => {
  const native = { id: 5, emit: t.mock.fn(() => true) };
  useVimp(t, { players: { getById: () => native } });
  const player = new VIMPPlayer({ vimpPlayer: native });
  const events = new VIMPEventsManager();
  t.mock.getter(RockMod, "instance", () => ({ net: { events } }));
  const warn = t.mock.method(console, "warn", () => {});
  assert.deepEqual(player.emitEvent("ping", 0, false), { ok: true });
  assert.deepEqual(native.emit.mock.calls[0].arguments, ["ping", 0, false]);
  native.emit = () => false;
  const refused = player.emitEvent("ping");
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /ping.*player 5/);
  assert.deepEqual(events.emitClient(player, "ping"), refused);
  assert.equal(warn.mock.callCount(), 1);
});

test("VIMP removes native internal listeners from the platform bus", (t) => {
  const platform = { on: t.mock.fn(), off: t.mock.fn() };
  useVimp(t, platform);
  const events = new VIMPEventsManager();
  const listener = () => {};
  events.onInternal({ playerConnected: listener });
  events.offInternal("playerConnected", listener);
  assert.equal(platform.off.mock.callCount(), 1);
  assert.deepEqual(platform.off.mock.calls[0].arguments, ["playerConnected", listener]);
});

test("VIMP client send errors identify the event and retain the platform reason", async (t) => {
  const { VIMPEventsManager: ClientEvents } = await loadClientModule(
    require.resolve("../dist/client/net/vimp/events/VIMPEventsManager"),
  );
  useVimp(t, {
    emitServer() {
      throw new RangeError("size limit");
    },
  });
  assert.throws(() => new ClientEvents().emitServer("update", "x"), /update.*size limit/);
});
