const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");
const { MockPlayer } = require("../dist/server/entities/mock/player/MockPlayer");

let PlayerControlSync;
let localClientControl;
before(async () => {
  const bundle = await rollup({
    input: require.resolve("../dist/client/entities/common/player/PlayerControlSync"),
    plugins: [nodeResolve(), commonjs()],
  });
  try {
    const { output } = await bundle.generate({ format: "es" });
    ({ PlayerControlSync, localClientControl } = await import(
      "data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")
    ));
  } finally {
    await bundle.close();
  }
});

const FROZEN = "rockMod:frozen";
const COLLISION = "rockMod:collisionDisabled";
const NO_PLAYERS = "rockMod:noPlayerCollision";

function view(id, handle, drivenVehicle = 0, x = 0) {
  return { id, handle, x, y: 0, z: 0, drivenVehicle };
}

function setup(local, remotes) {
  const calls = [];
  const platform = {
    local: () => local.current,
    remote: (id) => remotes.find((remote) => remote.id === id) ?? null,
    streamedRemotes: () => remotes,
    freeze: (handle, frozen) => calls.push(["freeze", handle, frozen]),
    setCollision: (handle, collision, keepPhysics) => calls.push(["collision", handle, collision, keepPhysics]),
    noCollision: (first, second) => calls.push(["pair", first, second]),
  };
  return { sync: new PlayerControlSync(platform), calls };
}

const pairs = (calls) =>
  new Set(calls.filter((call) => call[0] === "pair").map(([, first, second]) => `${first}-${second}`));

test("freeze holds on the current ped and is lifted once", () => {
  const local = { current: view(1, 100) };
  const { sync, calls } = setup(local, []);
  sync.applyMeta(1, FROZEN, true);
  sync.onFrame();
  local.current = view(1, 101);
  sync.onFrame();
  assert.deepEqual(calls, [
    ["freeze", 100, true],
    ["freeze", 101, true],
  ]);

  calls.length = 0;
  sync.applyMeta(1, FROZEN, null);
  sync.onFrame();
  sync.onFrame();
  assert.deepEqual(calls, [["freeze", 101, false]]);
});

test("a lifted server freeze keeps the client's own freeze", () => {
  const { sync, calls } = setup({ current: view(1, 100) }, []);
  localClientControl.frozen = true;
  try {
    sync.applyMeta(1, FROZEN, true);
    sync.onFrame();
    sync.applyMeta(1, FROZEN, undefined);
    sync.onFrame();
    assert.deepEqual(calls, [["freeze", 100, true]]);
  } finally {
    localClientControl.frozen = false;
  }
});

test("collision keeps physics as published and restores collision", () => {
  const { sync, calls } = setup({ current: view(1, 100) }, []);
  sync.applyMeta(1, COLLISION, { keepPhysics: true });
  sync.onFrame();
  sync.applyMeta(1, COLLISION, null);
  sync.onFrame();
  assert.deepEqual(calls, [
    ["collision", 100, false, true],
    ["collision", 100, true, true],
  ]);
});

test("two drivers without player collision skip the vehicle pair", () => {
  const { sync, calls } = setup({ current: view(1, 100, 500) }, [view(2, 200, 600)]);
  sync.applyMeta(2, NO_PLAYERS, true);
  sync.onFrame();
  const seen = pairs(calls);
  for (const pair of ["100-200", "200-100", "500-200", "100-600", "500-600", "600-500"]) {
    assert.ok(seen.has(pair), pair);
  }
});

test("a passenger's flag leaves the vehicle collidable", () => {
  // The remote rides as a passenger: the platform reports no driven vehicle.
  const { sync, calls } = setup({ current: view(1, 100, 500) }, [view(2, 200, 0)]);
  sync.applyMeta(2, NO_PLAYERS, true);
  sync.onFrame();
  const seen = pairs(calls);
  assert.ok(seen.has("100-200"));
  assert.ok(seen.has("500-200"));
  assert.ok(![...seen].some((pair) => pair.includes("600")));
});

test("the local flag covers every streamed player in range", () => {
  const { sync, calls } = setup({ current: view(1, 100) }, [view(2, 200), view(3, 300, 0, 80)]);
  sync.applyMeta(1, NO_PLAYERS, true);
  sync.onFrame();
  const seen = pairs(calls);
  assert.ok(seen.has("100-200"));
  assert.ok(!seen.has("100-300"));
});

test("a forgotten remote stops suppressing pairs", () => {
  const { sync, calls } = setup({ current: view(1, 100) }, [view(2, 200)]);
  sync.applyMeta(2, NO_PLAYERS, true);
  sync.forget(2);
  sync.onFrame();
  assert.equal(calls.length, 0);
});

test("the mock player keeps the freeze and collision policy", () => {
  const player = new MockPlayer({
    id: 1,
    type: 0,
    position: { x: 0, y: 0, z: 0 },
    dimension: 0,
    model: 0,
    rotation: { x: 0, y: 0, z: 0 },
  });
  assert.equal(player.frozen, false);
  assert.equal(player.collisionEnabled, true);
  assert.equal(player.collisionWithPlayers, true);
  player.freezePosition(true);
  player.setCollision(false, true);
  player.setCollisionWithPlayers(false);
  assert.equal(player.frozen, true);
  assert.equal(player.collisionEnabled, false);
  assert.equal(player.collisionWithPlayers, false);
});
