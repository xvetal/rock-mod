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

test("public SDK types expose counts, connection state, optional readiness and required client ped portraits", () => {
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

test("RockSandbox player and preview wrappers preserve native appearance snapshots and subscriptions", (t) => {
  const listeners = new Set();
  const failure = new Error("actor removed");
  const original = (error) => error === failure;
  function nativeActor(id) {
    return {
      id,
      snapshot: Object.freeze({ revision: "9007199254740993", status: "loading" }),
      getAppearanceState() {
        if (!this.snapshot) throw failure;
        return this.snapshot;
      },
      observeAppearance(callback) {
        if (!this.snapshot) throw failure;
        listeners.add(callback);
        this.stop = () => listeners.delete(callback);
        return this.stop;
      },
    };
  }
  const player = nativeActor(1);
  const ped = nativeActor(2);
  globalThis.rockSandbox = {
    players: { local: player, getConnectedById: () => player },
    peds: { create: () => ped, getById: () => ped },
  };
  t.after(() => delete globalThis.rockSandbox);
  const zero = { x: 0, y: 0, z: 0 };
  const preview = client.peds.create({ model: "mp_f_freemode_01", position: zero, rotation: zero, dimension: 0 });
  assert.equal(preview, client.peds.getByID(2));
  assert.equal(client.players.getLocalPlayer(), client.players.getByID(1));
  for (const [actor, native] of [
    [client.players.getLocalPlayer(), player],
    [preview, ped],
  ]) {
    assert.equal(actor.getAppearanceState(), native.snapshot);
    const received = [];
    const callback = (snapshot) => received.push(snapshot);
    const stop = actor.observeAppearance(callback);
    assert.equal(stop, native.stop);
    assert.ok(listeners.has(callback));
    for (const status of ["ready", "loading", "missing", "error"]) {
      native.snapshot = Object.freeze({ revision: "9007199254740994", status });
      for (const listener of listeners) listener(native.snapshot);
      assert.equal(received.at(-1), native.snapshot);
      assert.equal(actor.getAppearanceState(), native.snapshot);
    }
    stop();
    stop();
    assert.equal(listeners.size, 0);
    native.snapshot = null;
    assert.throws(() => actor.getAppearanceState(), original);
    assert.throws(() => actor.observeAppearance(callback), original);
  }
});

test("hair tint reset requires native support and preserves native errors on all three handles", (t) => {
  const failure = new Error("native appearance unavailable");
  const native = {
    clearHairColor(...args) {
      assert.equal(this, native);
      assert.deepEqual(args, []);
      throw failure;
    },
  };
  const legacy = { getAppearance: () => ({}), getAppearanceState: () => ({}) };
  const lookup = (id) => (id === 1 ? native : legacy);
  globalThis.rockSandbox = {
    players: { getById: lookup, getConnectedById: lookup },
    peds: { getById: lookup },
  };
  t.after(() => delete globalThis.rockSandbox);
  for (const pool of [server.players, client.players, client.peds]) {
    assert.equal(pool.getByID(2).clearHairColor, undefined);
    assert.throws(
      () => pool.getByID(1).clearHairColor(),
      (error) => error === failure,
    );
  }
});

test("older RockSandbox hosts do not advertise appearance readiness", (t) => {
  globalThis.rockSandbox = { players: { local: {} }, peds: { getById: () => ({}) } };
  t.after(() => delete globalThis.rockSandbox);
  for (const actor of [client.players.getLocalPlayer(), client.peds.getByID(1)]) {
    assert.equal(actor.getAppearanceState, undefined);
    assert.equal(actor.observeAppearance, undefined);
  }
});

test("RockSandbox peds forward portrait requests and preserve the native job and errors", async (t) => {
  const options = Object.freeze({ width: 192, height: 224, yaw: -15, lightPitch: 20 });
  const failure = new Error("portrait queue full");
  const cancelled = new Error("cancelled");
  let cancel;
  const result = new Promise((_, reject) => {
    cancel = () => reject(cancelled);
  });
  const job = Object.freeze({ result, cancel });
  const native = {
    isLocal: true,
    renderPortrait(input) {
      assert.equal(this, native);
      if (input === undefined) throw failure;
      assert.equal(input, options);
      return job;
    },
  };
  globalThis.rockSandbox = {
    peds: { create: () => native, getById: (id) => (id === 1 ? native : { isLocal: true }) },
  };
  t.after(() => delete globalThis.rockSandbox);
  const zero = { x: 0, y: 0, z: 0 };
  const ped = client.peds.create({ model: "mp_f_freemode_01", position: zero, rotation: zero, dimension: 0 });
  assert.equal(ped, client.peds.getByID(1));
  const request = ped.renderPortrait(options);
  assert.equal(request, job);
  request.cancel();
  await assert.rejects(request.result, (error) => error === cancelled);
  assert.throws(
    () => ped.renderPortrait(),
    (error) => error === failure,
  );
  const legacy = client.peds.getByID(2);
  assert.throws(
    () => legacy.renderPortrait(),
    /\[RockSandbox:client\] RockSandboxPed\.renderPortrait: not implemented/,
  );
});

test("RAGE:MP and VIMP peds explicitly reject portrait requests", async () => {
  const { RagePed } = await loadClientModule(require.resolve("../dist/client/entities/ragemp/ped/RagePed"));
  const { VIMPPed } = await loadClientModule(require.resolve("../dist/client/entities/vimp/ped/VIMPPed"));
  const rage = new RagePed({ mpEntity: {} });
  const vimp = new VIMPPed({});
  assert.throws(() => rage.renderPortrait(), /\[RAGE:MP\] ped\.renderPortrait is not supported/);
  assert.throws(() => vimp.renderPortrait(), /\[VIMP\] ped\.renderPortrait is not supported/);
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
