const assert = require("node:assert/strict");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");
const { MockPlayersManager } = require("../dist/server/entities/mock/player/MockPlayersManager");
const { RockMod } = require("../dist/server/RockMod");

test("count tracks registered players, not capacity or the largest ID", async () => {
  const { players } = await RockMod.create({ multiplayer: "Mock" });
  players.setMaxPlayers(64);
  assert.equal(players.count, 0);
  const first = players.simulateConnect({ id: 40 });
  players.simulateConnect({ id: 7 });
  assert.equal(players.count, 2);
  players.simulateDisconnect(first);
  assert.equal(players.count, 1);
  assert.equal(players.maxPlayers, 64);
});

test("the player limit is a positive integer or null", () => {
  const players = new MockPlayersManager();
  assert.equal(players.maxPlayers, null);
  players.setMaxPlayers(64);
  assert.equal(players.maxPlayers, 64);
  for (const invalid of [0, -1, 1.5, null]) {
    players.setMaxPlayers(invalid);
    assert.equal(players.maxPlayers, null);
  }
});

test("client diagnostics include the local player once and skip missing pools", async (t) => {
  const { RageUtilsManager } = await loadClientModule(require.resolve("../dist/client/utils/ragemp/RageUtilsManager"));
  const utils = new RageUtilsManager();
  const previous = global.mp;
  const local = { id: 3 };
  const remote = { id: 4 };
  const list = [remote];
  global.mp = { players: { local, toArray: () => list } };
  t.after(() => {
    if (previous === undefined) delete global.mp;
    else global.mp = previous;
  });
  assert.deepEqual(utils.readRuntimeEntities("players"), { runtime: "mp", entities: [local, remote] });
  assert.deepEqual(list, [remote]);
  list.push({ id: 3 });
  assert.deepEqual(utils.readRuntimeEntities("players").entities, list);
  assert.equal(utils.readRuntimeEntities("vehicles"), null);
});
