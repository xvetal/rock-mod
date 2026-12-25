const assert = require("node:assert/strict");
const { test } = require("node:test");
const { VIMPPlayer } = require("../dist/server/entities/vimp/player/VIMPPlayer");
const { EventEmitter } = require("node:events");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("VIMP client membership survives stream-out and ends on remote or local disconnect", async (t) => {
  const { RockMod } = await loadClientModule(require.resolve("rock-mod/client"));
  const remote = { id: 8 };
  const host = new EventEmitter();
  host.players = { all: [remote], local: { id: 7 } };
  for (const pool of ["objects", "vehicles", "peds", "colshapes", "markers", "blips"]) host[pool] = { all: [] };
  global.vimp = host;
  t.after(() => delete global.vimp);
  const client = await RockMod.create({ multiplayer: "VIMP" });
  assert.equal(client.world.map, null);
  assert.equal(
    client.onStopping(() => {}),
    false,
  );
  const { players, net } = client;
  const old = players.getByID(8);
  host.emit("playerStreamOut", remote);
  assert.equal(old.isConnected, true);
  assert.equal(players.count, 2);
  const quit = t.mock.fn((player) => [player.isConnected, players.count]);
  net.events.onInternal({ "rm::playerDisconnected": quit });
  host.emit("playerDisconnected", remote);
  assert.deepEqual(quit.mock.calls[0].result, [false, 1]);
  host.emit("playerConnected", remote);
  const current = players.getByID(8);
  assert.equal(current.isConnected, true);
  assert.equal(old.isConnected, false);
  host.players.local = null;
  host.emit("connectionStateChanged", { connected: false });
  assert.equal(current.isConnected, false);
  assert.equal(players.count, 0);
});

test("VIMP exposes the session address and verified hardware ID", () => {
  const player = new VIMPPlayer({ vimpPlayer: { ip: "2001:db8::7", identity: { hwid: "device-7" } } });
  assert.equal(player.ip, "2001:db8::7");
  assert.equal(player.serial, "device-7");

  const bot = new VIMPPlayer({ vimpPlayer: { ip: "", identity: null } });
  assert.equal(bot.ip, "");
  assert.equal(bot.serial, "");
});

test("fractional health keeps a living player alive and leaves a dead player at zero", () => {
  let hp = 42;
  const native = {
    get health() {
      return hp;
    },
    set health(value) {
      hp = Math.trunc(value);
    },
  };
  const player = new VIMPPlayer({ vimpPlayer: native });
  for (const [value, expected] of [
    [0.5, 1],
    [0, 0],
    [0.5, 0],
    [105, 100],
    [-1, 0],
  ]) {
    player.setHealth(value);
    assert.equal(hp, expected);
  }
});

test("reusing a VIMP ID cannot redirect an old player's events or RPC to the new session", async (t) => {
  const { VIMPEventsManager } = require("../dist/server/net/vimp/events/VIMPEventsManager");
  const { VIMPRPCManager } = require("../dist/server/net/vimp/rpc/VIMPRPCManager");
  const previous = global.vimp;
  let current = { id: 7 };
  global.vimp = { players: { getById: () => current }, on() {} };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  const events = new VIMPEventsManager();
  const rpc = new VIMPRPCManager(events);
  const old = new VIMPPlayer({ vimpPlayer: current });
  assert.equal(old.isExists, true);

  current = { id: 7, emit: t.mock.fn(() => false) };
  assert.equal(old.isExists, false);
  assert.throws(() => events.emitClient(old, "update"), /not found/);
  await assert.rejects(rpc.emitClient(old, "ping"), /not found/);
  assert.equal(current.emit.mock.callCount(), 0);
  assert.equal(new VIMPPlayer({ vimpPlayer: current }).isExists, true);
});
