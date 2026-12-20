const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { before, test } = require("node:test");
const { RockMod } = require("rock-mod");
const loadClientModule = require("../test-support/load-client-module.cjs");

let server, client;
before(async () => {
  const { RockMod: Client } = await loadClientModule(require.resolve("rock-mod/client"));
  server = await RockMod.create({ multiplayer: "RockSandbox" });
  client = await Client.create({ multiplayer: "RockSandbox" });
});

test("public SDK types expose read-only counts and connection state", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/entity-pools.ts"),
    ],
    { stdio: "inherit" },
  );
});

test("RockSandbox reads live counts, including zero, without enumerating native handles", (t) => {
  const host = (globalThis.rockSandbox = {});
  t.after(() => delete globalThis.rockSandbox);
  const common = ["players", "vehicles", "objects", "peds"];
  for (const [rm, pools] of [
    [server, [...common, "blips", "markers", "colshapes"]],
    [client, [...common, "cameras"]],
  ]) {
    for (const [index, name] of pools.entries()) {
      host[name] = { count: index + 1, all: assert.fail, connected: assert.fail };
      assert.equal(rm[name].count, index + 1);
      host[name].count = 0;
      assert.equal(rm[name].count, 0);
    }
  }
  for (const name of ["blips", "markers", "colshapes"]) assert.throws(() => client[name].count, /not implemented/);
});

test("on older hosts only client players count connected() instead of all()", (t) => {
  globalThis.rockSandbox = {
    players: { all: () => [{}] },
    objects: { all: () => [{}, {}, {}] },
  };
  t.after(() => delete globalThis.rockSandbox);
  assert.equal(server.players.count, 1);
  assert.equal(server.objects.count, 3);
  rockSandbox.players.connected = () => [{}, {}];
  assert.equal(client.players.count, 2);
  assert.equal(client.objects.count, 3);
});

test("a retained player stays connected outside stream range but not during the disconnect callback", (t) => {
  const native = { id: 7, isConnected: true, isExists: true };
  const observers = new Set();
  globalThis.rockSandbox = {
    players: {
      getConnectedById: () => (native.isConnected ? native : null),
      observeLifecycle(callback) {
        observers.add(callback);
        return () => observers.delete(callback);
      },
    },
    on() {},
  };
  t.after(() => delete globalThis.rockSandbox);
  const player = client.players.getByID(7);
  const departures = [];
  client.net.events.onInternal({
    "rm::playerDisconnected": (leaving) => departures.push([leaving, leaving.isConnected]),
  });
  native.isExists = false;
  assert.equal(player.isExists, false);
  assert.equal(player.isConnected, true);
  native.isConnected = false;
  for (const observe of observers) observe({ type: "disconnected", player: native });
  assert.equal(departures.length, 1);
  assert.equal(departures[0][0], player);
  assert.equal(departures[0][1], false);
  assert.equal(player.isConnected, false);
});
