const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");
const { RockMod } = require("../dist/server/RockMod");
const { VIMPRPCManager: ServerRPC } = require("../dist/server/net/vimp/rpc/VIMPRPCManager");
const { VIMPEventsManager } = require("../dist/server/net/vimp/events/VIMPEventsManager");
const { ServerInternalEventName } = require("../dist/server/net/common/events/types");

let ClientRPC;
before(async () => {
  ({ VIMPRPCManager: ClientRPC } = await loadClientModule(
    require.resolve("../dist/client/net/vimp/rpc/VIMPRPCManager"),
  ));
});

function connect(t) {
  const player = { id: 12, isExists: true };
  const players = { findByID: (id) => (id === player.id ? player : null) };
  t.mock.getter(RockMod, "instance", () => ({ players }));
  const toClient = {};
  const toServer = {};
  const sender = {
    id: player.id,
    emit(name, ...args) {
      toClient[name](...args);
      return true;
    },
  };
  const previous = global.vimp;
  global.vimp = {
    players: { getById: (id) => (id === sender.id ? sender : null) },
    on: (name, callback) => (toServer[name] = callback),
    emitServer: (name, ...args) => toServer[name](sender, ...args),
  };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  const events = new VIMPEventsManager();
  const server = new ServerRPC(events);
  global.vimp.on = (name, callback) => (toClient[name] = callback);
  const client = new ClientRPC();
  return { player, client, server, events, toClient, sender };
}

test("VIMP RPC routes concurrent calls in both directions and keeps argument order", async (t) => {
  const { player, client, server } = connect(t);
  const echo = (...args) => args;
  client.register("echo", echo);
  server.register("echo", async (source, ...args) => {
    assert.equal(source, player);
    return args;
  });
  const results = await Promise.all([
    client.emitServer("echo", 0, "x", false, { key: 3 }),
    server.emitClient(player, "echo", true, ["a", "b"], ""),
  ]);
  assert.deepEqual(results, [
    [0, "x", false, { key: 3 }],
    [true, ["a", "b"], ""],
  ]);
  assert.equal(client.getHandler("echo"), echo);
  client.unregister("echo");
  assert.equal(client.getHandler("echo"), undefined);
  await assert.rejects(server.emitClient(player, "echo"), /not registered/);
});

test("VIMP RPC propagates handler errors and rejects calls when either side disconnects", async (t) => {
  const { player, client, server, events, toClient } = connect(t);
  server.register("fail", async () => {
    throw new Error("handler failed");
  });
  await assert.rejects(client.emitServer("fail"), /handler failed/);
  const pending = () => new Promise(() => {});
  client.register("wait", pending);
  server.register("wait", pending);
  const toPlayer = server.emitClient(player, "wait");
  const toHost = client.emitServer("wait");
  events.emitInternal(ServerInternalEventName.PlayerQuit, player, "disconnect", "");
  toClient.connectionStateChanged({ connected: false });
  await assert.rejects(toPlayer, /player 12 left/);
  await assert.rejects(toHost, /connection to the server lost/);
});

test("VIMP RPC cancels timeouts when the platform refuses to send", async (t) => {
  const { player, client, server, sender } = connect(t);
  const clear = t.mock.method(global, "clearTimeout");
  t.mock.method(global, "setTimeout", () => ({}));
  sender.emit = () => false;
  await assert.rejects(server.emitClient(player, "test"), /not delivered/);
  const refuse = () => {
    throw new RangeError("too large");
  };
  sender.emit = refuse;
  global.vimp.emitServer = refuse;
  await assert.rejects(server.emitClient(player, "test"), /too large/);
  await assert.rejects(client.emitServer("test"), /too large/);
  assert.equal(clear.mock.callCount(), 3);
});
