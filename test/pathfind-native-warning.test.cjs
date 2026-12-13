const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");

let PathfindManager;
before(async () => {
  const bundle = await rollup({
    input: require.resolve("../dist/client/game/vimp/pathfind/VIMPPathfindManager"),
    plugins: [nodeResolve(), commonjs()],
  });
  try {
    const { output } = await bundle.generate({ format: "es" });
    ({ VIMPPathfindManager: PathfindManager } = await import(
      "data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")
    ));
  } finally {
    await bundle.close();
  }
});

function setup(t, pathfind) {
  const warnings = [];
  let now = 1_000_000;
  globalThis.vimp = { natives: { pathfind } };
  t.mock.method(console, "warn", (message) => warnings.push(message));
  t.mock.method(Date, "now", () => now);
  t.after(() => delete globalThis.vimp);
  return { warnings, advance: (ms) => (now += ms) };
}

const failing = {
  getPosAlongGpsTypeRoute: () => {
    throw new Error("native exploded");
  },
  getGpsBlipRouteFound: () => {
    throw new Error("blip native exploded");
  },
};

test("a throwing route native keeps the empty answer and warns with the method and reason", (t) => {
  const { warnings } = setup(t, failing);
  const manager = new PathfindManager();
  assert.equal(manager.getPointAlongGpsRoute("waypoint", 10), null);
  assert.deepEqual(manager.getGpsBlipRoute(), { isFound: false, length: 0 });
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /getPointAlongGpsRoute.*native exploded/);
  assert.match(warnings[1], /getGpsBlipRoute.*blip native exploded/);
});

test("repeated failures warn once per window for each method", (t) => {
  const { warnings, advance } = setup(t, failing);
  const manager = new PathfindManager();
  for (let frame = 0; frame < 100; frame += 1) manager.getPointAlongGpsRoute("waypoint", 10);
  manager.getGpsBlipRoute();
  assert.equal(warnings.length, 2);
  advance(4999);
  manager.getPointAlongGpsRoute("waypoint", 10);
  assert.equal(warnings.length, 2);
  advance(1);
  manager.getPointAlongGpsRoute("waypoint", 10);
  assert.equal(warnings.length, 3);
});

test("no route is not a failure and stays silent", (t) => {
  const { warnings } = setup(t, {
    getPosAlongGpsTypeRoute: () => ({ return: false, result: { x: 0, y: 0, z: 0 } }),
    getGpsBlipRouteFound: () => false,
    getGpsBlipRouteLength: () => 0,
  });
  const manager = new PathfindManager();
  assert.equal(manager.getPointAlongGpsRoute("waypoint", 10), null);
  assert.deepEqual(manager.getGpsBlipRoute(), { isFound: false, length: 0 });
  assert.equal(warnings.length, 0);
});
