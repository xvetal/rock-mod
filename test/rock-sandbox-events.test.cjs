"use strict";
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { EventEmitter } = require("node:events");
const { test } = require("node:test");
const { RockSandboxEventsManager } = require("../dist/server/net/rock-sandbox/events/RockSandboxEventsManager");

test("the public declarations accept the same literal names for on, off and emit", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/server-events.ts"),
    ],
    { stdio: "inherit" },
  );
});

function setup(t) {
  const host = new EventEmitter();
  const clients = new EventEmitter();
  host.onClient = clients.on.bind(clients);
  host.offClient = clients.off.bind(clients);
  globalThis.rockSandbox = host;
  t.after(() => delete globalThis.rockSandbox);
  return { host, clients, events: new RockSandboxEventsManager() };
}

test("only active admission checks enable the host gate and each returns its own result", async (t) => {
  const { host, events } = setup(t);
  events.onInternal({ "rm::playerConnected": () => {} });
  assert.equal(host.listenerCount("playerConnecting"), 0);

  const writes = [];
  const native = Object.freeze({
    name: "Ada",
    ip: "::1",
    profileId: "profile",
    setName: (name) => writes.push(["name", name]),
    setPosition: (p) => writes.push(p),
    setHeading: (n) => writes.push(n),
    setDimension: (n) => writes.push(n),
    setHealth: (n) => writes.push(n),
    setArmour: (n) => writes.push(n),
    freezePosition: (enabled) => writes.push(["freeze", enabled]),
    setPassiveMode: (enabled) => writes.push(["passive", enabled]),
    setLoadout: (loadout) => writes.push(["loadout", loadout]),
    reject: (message) => writes.push(message),
  });
  let connection;
  const first = (value) => {
    connection = value;
    assert.ok(Object.isFrozen(value));
    assert.notEqual(value, native);
    assert.deepEqual([value.name, value.ip, value.profileId], ["Ada", "::1", "profile"]);
    assert.equal(value.id, undefined);
    assert.equal(value.accept, undefined);
    value.setName("Pending");
    value.setPosition({ x: 1, y: 2, z: 3 });
    value.setLoadout("default");
  };
  const second = async (value) => {
    assert.equal(value, connection);
    await Promise.resolve();
    value.setName("");
    assert.equal(value.name, "Ada");
    value.setHeading(-90);
    value.setDimension(42);
    value.setHealth(1);
    value.setArmour(100);
    value.freezePosition(true);
    value.setPassiveMode(false);
    value.setLoadout("empty");
    value.reject("Denied");
  };
  events.onInternal({ "rm::playerConnecting": first });
  events.onInternal({ "rm::playerConnecting": second });
  events.onInternal({ "rm::playerConnecting": first });
  events.offInternal("rm::playerConnecting", first);
  const listeners = host.listeners("playerConnecting");
  assert.equal(listeners.length, 2);
  const results = listeners.map((listener) => listener(native));
  assert.equal(results[0], undefined);
  assert.ok(results[1] instanceof Promise);
  await results[1];
  assert.deepEqual(writes, [
    ["name", "Pending"],
    { x: 1, y: 3, z: -2 },
    ["loadout", "default"],
    ["name", ""],
    -90,
    42,
    1,
    100,
    ["freeze", true],
    ["passive", false],
    ["loadout", "empty"],
    "Denied",
  ]);
  events.offInternal("rm::playerConnecting", first);
  events.offInternal("rm::playerConnecting", second);
  assert.equal(host.listenerCount("playerConnecting"), 0);
});

test("admission and player handles distinguish transport security from an issuer identity", (t) => {
  const { host, events } = setup(t);
  let connection;
  let player;
  let quit;
  events.onInternal({
    "rm::playerConnecting": (value) => {
      connection = value;
    },
    "rm::playerConnected": (value) => {
      player = value;
    },
    "rm::playerQuit": (value, _type, _reason, snapshot) => {
      assert.equal(value, player);
      assert.equal("isSecure" in snapshot, false);
      assert.equal("verifiedId" in snapshot, false);
      quit = value;
    },
  });

  const maxId = "18446744073709551615";
  for (const [fields, secure, subject] of [
    [{}, false, null],
    [{ isSecure: false, verifiedId: null }, false, null],
    [{ isSecure: true, verifiedId: null }, true, null],
    [{ isSecure: true, verifiedId: maxId }, true, maxId],
    [{ isSecure: false, verifiedId: maxId }, false, null],
    [{ isSecure: "true", verifiedId: maxId }, false, null],
    [{ isSecure: true, verifiedId: 42 }, true, null],
  ]) {
    const native = { id: 7, name: "Ada", profileId: "local-profile", ...fields };
    host.emit("playerConnecting", Object.freeze({ ...native }));
    host.emit("playerConnected", native);
    host.emit("playerDisconnected", native, {
      exitType: "disconnect",
      reason: "",
      snapshot: { id: 7, position: { x: 0, y: 0, z: 0 } },
    });
    assert.equal(connection.profileId, "local-profile");
    assert.equal(player.socialClub, "local-profile");
    assert.equal(quit, player);
    for (const value of [connection, player]) {
      assert.equal(value.isSecure, secure);
      assert.equal(value.verifiedId, subject);
      assert.throws(() => {
        value.isSecure = !secure;
      }, TypeError);
      assert.throws(() => {
        value.verifiedId = "42";
      }, TypeError);
    }
  }
});

test("gameplay callbacks reach the host separately, while local emit stops at the original exception", async (t) => {
  const { host, events } = setup(t);
  const error = new Error("failure");
  const received = [];
  const fail = (player) => {
    received.push(player);
    throw error;
  };
  const reject = async (player) => {
    received.push(player);
    throw error;
  };
  events.onInternal({ "rm::playerConnected": fail });
  events.onInternal({ "rm::playerConnected": reject });
  const [sync, asyncHandler] = host.listeners("playerConnected");
  const native = { id: 8 };
  assert.throws(
    () => sync(native),
    (caught) => caught === error,
  );
  await assert.rejects(asyncHandler(native), (caught) => caught === error);
  assert.equal(received[0], received[1]);
  assert.notEqual(received[0], native);
  const local = { id: 9 };
  assert.throws(
    () => events.emitInternal("rm::playerConnected", local),
    (caught) => caught === error,
  );
  assert.equal(received.length, 3);
  assert.equal(received[2], local);
  events.offInternal("rm::playerConnected", fail);
  events.offInternal("rm::playerConnected", reject);
  assert.equal(host.listenerCount("playerConnected"), 0);
  assert.equal(host.listenerCount("rm::playerConnected"), 0);
});

test("quit listeners share a frozen snapshot and precede earlier disconnected subscriptions", (t) => {
  const { host, events } = setup(t);
  const order = [];
  const disconnected = () => order.push("first");
  const quit = (player, type, reason, snapshot) => {
    assert.equal(player.id, 4);
    assert.equal(type, "kicked");
    assert.equal(reason, "Bye");
    order.push(snapshot);
  };
  events.onInternal({ "rm::playerDisconnected": disconnected });
  events.onInternal({ "rm::playerDisconnected": () => order.push("second") });
  events.onInternal({ "rm::playerDisconnected": disconnected });
  events.onInternal({ "rm::playerQuit": quit });
  events.offInternal("rm::playerDisconnected", disconnected);
  events.onInternal({ "rm::playerQuit": quit });
  events.onInternal({ "rm::playerDisconnected": () => order.push("third") });
  host.emit(
    "playerDisconnected",
    { id: 4 },
    {
      exitType: "kicked",
      reason: "Bye",
      snapshot: { id: 4, position: { x: 5, y: 1, z: -6 } },
    },
  );
  const [snapshot, other, ...rest] = order;
  assert.equal(snapshot, other);
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.position));
  assert.deepEqual(snapshot.position, { x: 5, y: 6, z: 1 });
  assert.deepEqual(rest, ["first", "second", "third"]);
});

test("client listeners use the named client registry, wrap only the sender and return rejected promises", async (t) => {
  const { host, clients, events } = setup(t);
  const native = { id: 1 };
  const payload = { data: 2 };
  const handler = async (player, data) => {
    assert.notEqual(player, native);
    assert.equal(player.id, 1);
    assert.equal(data, payload);
    throw new Error("client listener");
  };
  events.onClient({ message: handler });
  events.onClient({ message: handler });
  events.offClient("message", handler);
  assert.equal(host.listenerCount("rm::client:message"), 0);
  assert.equal(clients.listenerCount("message"), 1);
  await assert.rejects(clients.listeners("message")[0](native, payload), /client listener/);
  events.offClient("message", handler);
  assert.equal(clients.listenerCount("message"), 0);
});
