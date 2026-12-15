const assert = require("node:assert/strict");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("VIMP reports deleted metadata as null and preserves falsy values and previous data", async (t) => {
  const { VIMPSyncedMetaBridge } = await loadClientModule(
    require.resolve("../dist/client/net/vimp/events/VIMPSyncedMetaBridge"),
  );
  const handlers = {};
  const previous = global.vimp;
  global.vimp = {
    entities: { ENTITY_TYPE: { Player: 1 } },
    on: (name, callback) => (handlers[name] = callback),
  };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  const player = { id: 7 };
  const emitInternal = t.mock.fn();
  const players = { findByRemoteId: (id) => (id === player.id ? player : null) };
  new VIMPSyncedMetaBridge({ emitInternal }, { players }).register();
  for (const newValue of [undefined, 0, false, ""]) {
    handlers.streamSyncedMetaChange({ entityType: 1, entityId: 7, key: "value", newValue, oldValue: 9 });
  }
  assert.deepEqual(
    emitInternal.mock.calls.map((call) => call.arguments),
    [null, 0, false, ""].map((value) => ["rm::syncedMetaChange", player, "value", value, 9]),
  );
});
