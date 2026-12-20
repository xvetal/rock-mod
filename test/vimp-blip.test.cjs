const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");

let BlipsManager;
before(async () => {
  const bundle = await rollup({
    input: require.resolve("../dist/client/entities/vimp/blip/VIMPBlipsManager"),
    plugins: [nodeResolve(), commonjs()],
  });
  try {
    const { output } = await bundle.generate({ format: "es" });
    ({ VIMPBlipsManager: BlipsManager } = await import(
      "data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")
    ));
  } finally {
    await bundle.close();
  }
});

function setup(t, remote) {
  const calls = [];
  const handlers = {};
  const raw = {
    id: 1,
    remoteId: remote ? 7 : null,
    handle: 10,
    isExists: true,
    position: { x: 1, y: 2, z: 3 },
    sprite: 1,
    color: 2,
    alpha: 255,
    scale: 1,
    rotation: 0,
    name: "",
    shortRange: false,
  };
  const hud = new Proxy(
    {},
    {
      get:
        (_, method) =>
        (...args) =>
          calls.push([method, ...args]),
    },
  );
  const previous = global.vimp;
  global.vimp = {
    natives: { hud },
    blips: { all: [raw] },
    on: (event, handler) => {
      handlers[event] = handler;
    },
  };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  const manager = new BlipsManager({ emitInternal() {} });
  return { raw, blip: manager.getByID(1), manager, calls, handlers };
}

test("count retains unstreamed blips but prunes destroyed wrappers just like all()", (t) => {
  const { raw, manager } = setup(t, true);
  raw.handle = 0;
  assert.equal(manager.count, 1);
  raw.isExists = false;
  assert.equal(manager.count, 0);
  assert.deepEqual([...manager.iterator.all()], []);
});

test("local setters use VIMP state and respect a failed update", (t) => {
  const { raw, blip, calls } = setup(t, false);
  raw.setPosition = (p) => {
    raw.position = p;
    raw.handle = 11;
    return true;
  };
  raw.setSprite = () => false;
  raw.setColor = (value) => {
    raw.color = value;
    return true;
  };
  raw.setShowHeadingIndicator = (value) => {
    calls.push(["localHeading", value]);
    return true;
  };
  blip.setCoords(4, 5, 6, false, false, false, false);
  blip.setSprite(99);
  blip.setColor(12);
  blip.setShowHeadingIndicator(true);
  assert.equal(blip.sprite, 1);
  assert.equal(blip.handle, 11);
  assert.equal(blip.position.z, 6);
  assert.equal(blip.color, 12);
  assert.deepEqual(calls, [["localHeading", true]]);
});

test("remote stream-in preserves overrides and accepts a newer server position before any getter", (t) => {
  const { raw, blip, calls, handlers } = setup(t, true);
  raw.handle = 0;
  blip.setCoords(4, 5, 6, false, false, false, false);
  blip.setAlpha(128);
  blip.setShowHeadingIndicator(true);
  assert.deepEqual(calls, []);
  raw.handle = 20;
  handlers.blipStreamIn(raw);
  assert.ok(calls.some(([name, handle, x]) => name === "setBlipCoords" && handle === 20 && x === 4));
  assert.ok(
    calls.some(([name, handle, value]) => name === "showHeadingIndicatorOnBlip" && handle === 20 && value === true),
  );
  calls.length = 0;
  raw.position = { x: 9, y: 8, z: 7 };
  raw.alpha = 42;
  raw.handle = 30;
  handlers.blipStreamIn(raw);
  assert.ok(calls.every(([name]) => name !== "setBlipCoords" && name !== "setBlipAlpha"));
  assert.equal(blip.position.x, 9);
  assert.equal(blip.alpha, 42);
});

test("a dead wrapper cannot change cached or drawn appearance", (t) => {
  const { raw, blip, calls } = setup(t, true);
  raw.isExists = false;
  blip.setAlpha(123);
  blip.setCoords(4, 5, 6, false, false, false, false);
  assert.equal(blip.alpha, 255);
  assert.equal(blip.position.x, 1);
  assert.deepEqual(calls, []);
});

test("switching a remote sprite restores the server appearance and client overrides", (t) => {
  const { raw, blip, calls } = setup(t, true);
  raw.name = "North\0Depot";
  raw.scale = 0.75;
  raw.shortRange = true;
  blip.setColor(4);
  blip.setRotation(84.6);
  blip.setShowHeadingIndicator(true);
  calls.length = 0;
  blip.setSprite(40);
  assert.deepEqual(calls, [
    ["setBlipSprite", 10, 40],
    ["setBlipColour", 10, 4],
    ["setBlipAlpha", 10, 255],
    ["setBlipScale", 10, 0.75],
    ["setBlipAsShortRange", 10, true],
    ["setBlipRotation", 10, 85],
    ["beginTextCommandSetBlipName", "STRING"],
    ["addTextComponentSubstringPlayerName", "North Depot"],
    ["endTextCommandSetBlipName", 10],
    ["showHeadingIndicatorOnBlip", 10, true],
  ]);
});

test("an explicit server update cancels the override even when the value repeats", (t) => {
  const { raw, blip, calls, handlers } = setup(t, true);
  blip.setColor(12);
  blip.setCoords(4, 5, 6, false, false, false, false);
  raw.position = { x: 8, y: 8, z: 8 };
  handlers.blipUpdated(raw, ["position"]);
  raw.position = { x: 1, y: 2, z: 3 };
  handlers.blipUpdated(raw, ["position", "color"]);
  raw.handle = 20;
  calls.length = 0;
  handlers.blipStreamIn(raw);
  assert.deepEqual(calls, []);
  assert.equal(blip.position.x, 1);
  assert.equal(blip.color, 2);
});

test("remote GPS routes survive stream-in and sprite changes until disabled", (t) => {
  const { raw, blip, calls, handlers } = setup(t, true);
  raw.handle = 0;
  blip.setRoute(true, 0);
  assert.deepEqual(calls, []);
  raw.handle = 20;
  handlers.blipStreamIn(raw);
  const route = [
    ["setBlipRoute", 20, true],
    ["setBlipRouteColour", 20, 0],
  ];
  assert.deepEqual(calls, route);
  calls.length = 0;
  blip.setSprite(40);
  assert.deepEqual(
    calls.filter(([name]) => name.startsWith("setBlipRoute")),
    route,
  );
  calls.length = 0;
  blip.setRoute(false, 4);
  raw.handle = 30;
  handlers.blipStreamIn(raw);
  assert.deepEqual(
    calls.filter(([name]) => name.startsWith("setBlipRoute")),
    [["setBlipRoute", 20, false]],
  );
});

test("local GPS follows a replacement handle and a sprite reset", (t) => {
  const { raw, blip, calls } = setup(t, false);
  raw.setPosition = () => {
    raw.handle = 11;
    return true;
  };
  raw.setSprite = () => true;
  blip.setRoute(true, 6);
  calls.length = 0;
  blip.setPosition({ x: 2, y: 3, z: 1 });
  blip.setSprite(4);
  const route = [
    ["setBlipRoute", 11, true],
    ["setBlipRouteColour", 11, 6],
  ];
  assert.deepEqual(calls, [...route, ...route]);
});
