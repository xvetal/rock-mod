const assert = require("node:assert/strict");
const { test } = require("node:test");
const { RockMod } = require("../dist/server/RockMod");

for (const platform of ["RAGE:MP", "alt:V"]) {
  test(`${platform} resolves the client sender and removes only the requested listener`, (t) => {
    const listeners = new Set();
    function add(name, callback) {
      assert.equal(name, "ping");
      listeners.add(callback);
    }
    function remove(name, callback) {
      assert.equal(name, "ping");
      listeners.delete(callback);
    }
    const previous = { mp: global.mp, AltVServer: global.AltVServer };
    global.mp = { players: { exists: (player) => player.valid }, events: { add, remove } };
    global.AltVServer = { Player: {}, onClient: add, offClient: remove };
    t.after(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete global[key];
        else global[key] = value;
      }
    });
    const Manager =
      platform === "RAGE:MP"
        ? require("../dist/server/net/ragemp/events/RageEventsManager").RageEventsManager
        : require("../dist/server/net/altv/events/AltVEventsManager").AltVEventsManager;
    const player = { id: 8 };
    const players = { findByID: (id) => (id === player.id ? player : null) };
    t.mock.getter(RockMod, "instance", () => ({ players }));
    const events = new Manager();
    const seen = [];
    const first = () => assert.fail("unsubscribed handler called");
    const second = (...args) => seen.push(args);
    events.onClient({ ping: first });
    events.onClient({ ping: second });
    events.onClient({ ping: first });
    events.offClient("ping", first);
    assert.equal(listeners.size, 1);

    const warn = t.mock.method(console, "warn", () => {});
    for (const receive of listeners) {
      receive({ id: 8, valid: true }, 0, "x", false);
      receive({ id: 8, valid: false });
      receive({ id: 9, valid: true });
    }
    assert.equal(warn.mock.callCount(), 2);
    assert.deepEqual(seen, [[player, 0, "x", false]]);
    assert.equal(seen[0][0], player);
    events.offClient("ping", second);
    assert.equal(listeners.size, 0);
  });
}
