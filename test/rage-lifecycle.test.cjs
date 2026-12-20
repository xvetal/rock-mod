const assert = require("node:assert/strict");
const { test } = require("node:test");
const { RockMod } = require("../dist/server/RockMod");
const { RagePlayersManager } = require("../dist/server/entities/ragemp/player/RagePlayersManager");
const { RageBaseObject } = require("../dist/server/entities/ragemp/baseObject/RageBaseObject");
const { RageBaseObjectsManager } = require("../dist/server/entities/ragemp/baseObject/RageBaseObjectsManager");
const { ServerInternalEventName: events } = require("../dist/server/net/common/events/types");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the RAGE client retires membership before quit listeners and never reattaches old references", async (t) => {
  const { RockMod: Client } = await loadClientModule(require.resolve("rock-mod/client"));
  const handlers = {};
  const native = { id: 8, type: "player" };
  global.mp = {
    events: {
      add: (name, fn) => Object.assign(handlers, typeof name === "string" ? { [name]: fn } : name),
      call: (name, ...args) => handlers[name]?.(...args),
    },
    players: { at: () => native, exists: () => true },
  };
  t.after(() => delete global.mp);
  const { players, net } = await Client.create({ multiplayer: "RageMP" });
  handlers.playerJoin(native);
  const old = players.getByID(8);
  handlers.entityStreamOut(native);
  assert.equal(old.isConnected, true);
  assert.equal(players.count, 1);
  const quit = t.mock.fn((player) => [player.isConnected, players.count]);
  net.events.onInternal({ "rm::playerDisconnected": quit });
  handlers.playerQuit(native);
  assert.deepEqual(quit.mock.calls[0].result, [false, 0]);
  handlers.playerJoin(native);
  assert.equal(players.getByID(8).isConnected, true);
  assert.equal(old.isConnected, false);
});

function setup(t) {
  const handlers = {};
  const emitted = [];
  const previous = global.mp;
  global.mp = {
    events: {
      add(name, handler) {
        handlers[name] = handler;
      },
      call(name, ...args) {
        handlers[name]?.(...args);
      },
    },
  };
  t.after(() => {
    if (previous === undefined) delete global.mp;
    else global.mp = previous;
  });
  const net = {
    events: {
      onInternal(bindings) {
        Object.assign(handlers, bindings);
      },
      emitInternal(name, ...args) {
        emitted.push([name, ...args]);
        handlers[name]?.(...args);
      },
      emitAllClients() {},
    },
  };
  t.mock.getter(RockMod, "instance", () => ({ net }));
  const players = new RagePlayersManager(net);
  return { handlers, emitted, players };
}

test("both player removal orders deliver the quit and disconnect exactly once", (t) => {
  const { handlers, emitted, players } = setup(t);
  for (const destroyFirst of [true, false]) {
    const native = { id: 8, type: "player" };
    handlers.playerJoin(native);
    const player = players.getByID(8);
    emitted.length = 0;
    if (destroyFirst) mp.events.call("entityDestroyed", native);
    handlers.playerQuit({ id: 8, type: "player" }, "kicked", "AFK");
    if (!destroyFirst) mp.events.call("entityDestroyed", native);
    assert.deepEqual(emitted, [
      [events.PlayerQuit, player, "kicked", "AFK"],
      [events.EntityDestroyed, player],
      [events.PlayerDisconnected, player],
    ]);
    assert.equal(players.findByID(8), null);
  }
});

test("a quit for an unregistered player leaves the lifecycle events untouched", (t) => {
  const { handlers, emitted } = setup(t);
  const warn = t.mock.method(console, "warn", () => {});
  handlers.playerQuit({ id: 8, type: "player" }, "timeout", "");
  assert.equal(warn.mock.callCount(), 1);
  assert.deepEqual(emitted, []);
});

test("late callbacks for an old player leave the next owner of that ID registered", (t) => {
  const { handlers, emitted, players } = setup(t);
  const old = { id: 8, type: "player" };
  const oldQuit = { id: 8, type: "player" };
  handlers.playerJoin(old);
  handlers.playerQuit(oldQuit, "disconnect", "");
  const current = { id: 8, type: "player" };
  handlers.playerJoin(current);
  const player = players.getByID(8);
  emitted.length = 0;
  mp.events.call("entityDestroyed", old);
  handlers.playerQuit(old, "timeout", "");
  handlers.playerQuit(oldQuit, "timeout", "");
  assert.equal(players.findByID(8), player);
  assert.deepEqual(emitted, []);
});

test("a repeated quit inside a listener or a throwing listener cannot strand a player", (t) => {
  const { handlers, emitted, players } = setup(t);
  const native = { id: 3, type: "player" };
  const nestedQuit = { id: 3, type: "player" };
  handlers.playerJoin(native);
  const player = players.getByID(3);
  handlers[events.PlayerQuit] = () => {
    delete handlers[events.PlayerQuit];
    assert.equal(players.getByID(3), player);
    handlers.playerQuit(nestedQuit, "timeout", "");
    throw Error("listener failed");
  };
  emitted.length = 0;
  assert.throws(() => handlers.playerQuit(native, "disconnect", ""), /listener failed/);
  assert.equal(players.findByID(3), null);
  assert.deepEqual(
    emitted.map(([name]) => name),
    [events.PlayerQuit, events.EntityDestroyed, events.PlayerDisconnected],
  );
  handlers.playerJoin({ id: 3, type: "player" });
  const next = players.getByID(3);
  emitted.length = 0;
  handlers.playerQuit(nestedQuit, "timeout", "");
  assert.equal(players.findByID(3), next);
  assert.deepEqual(emitted, []);
});

test("a throwing entity destruction listener still delivers the disconnect once", (t) => {
  const { handlers, emitted, players } = setup(t);
  const error = t.mock.method(console, "error", () => {});
  handlers.playerJoin({ id: 4, type: "player" });
  const player = players.getByID(4);
  handlers[events.EntityDestroyed] = () => {
    throw Error("destroy listener failed");
  };
  emitted.length = 0;
  handlers.playerQuit({ id: 4, type: "player" }, "disconnect", "");
  handlers.playerQuit({ id: 4, type: "player" }, "disconnect", "");
  assert.equal(players.findByID(4), null);
  assert.equal(error.mock.callCount(), 1);
  assert.deepEqual(
    emitted.filter(([name]) => name === events.PlayerDisconnected),
    [[events.PlayerDisconnected, player]],
  );
});

test("a late quit of a replaced player leaves the next owner of the id registered", (t) => {
  const { handlers, emitted, players } = setup(t);
  const old = { id: 6, type: "player" };
  handlers.playerJoin(old);
  const stale = players.getByID(6);
  old.isExists = () => false;
  handlers.playerJoin({ id: 6, type: "player" });
  const current = players.getByID(6);
  emitted.length = 0;
  handlers.playerQuit(old, "timeout", "");
  assert.equal(players.findByID(6), current);
  assert.deepEqual(
    emitted.map(([name]) => name),
    [events.PlayerQuit, events.PlayerDisconnected],
  );
  assert.equal(emitted[0][1], stale);
});

test("duplicate object destruction cannot unregister a new object with the same ID", (t) => {
  const { emitted } = setup(t);
  const objects = new RageBaseObjectsManager({ baseObjectsType: "object" });
  const old = {
    id: 5,
    type: "object",
    destroy() {
      mp.events.call("entityDestroyed", old);
    },
  };
  const first = new RageBaseObject({ mpEntity: old });
  objects.registerBaseObject(first);
  first.destroy();
  const current = new RageBaseObject({ mpEntity: { id: 5, type: "object" } });
  objects.registerBaseObject(current);
  mp.events.call("entityDestroyed", old);
  assert.equal(objects.getByID(5), current);
  assert.deepEqual(
    emitted.filter(([name]) => name === events.EntityDestroyed),
    [[events.EntityDestroyed, first]],
  );
});

test("RAGE reports the old and new dimension only when the player moves", (t) => {
  const { handlers, players, emitted } = setup(t);
  handlers.playerJoin({ id: 9, type: "player", dimension: 2 });
  const player = players.getByID(9);
  emitted.length = 0;
  player.setDimension(2);
  player.setDimension(6);
  player.setDimension(6);
  assert.deepEqual(emitted, [[events.PlayerDimensionChange, player, 2, 6]]);
});
