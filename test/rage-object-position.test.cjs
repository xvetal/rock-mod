const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");

let RageObject;
before(async () => {
  const bundle = await rollup({
    input: require.resolve("../dist/client/entities/ragemp/object/RageObject"),
    plugins: [nodeResolve(), commonjs()],
  });
  try {
    const { output } = await bundle.generate({ format: "es" });
    ({ RageObject } = await import("data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")));
  } finally {
    await bundle.close();
  }
});

test("an attached object follows its game handle through movement, stream-out and stream-in", () => {
  const synced = { x: 1, y: 2, z: 3 };
  let live = { x: 0, y: 0, z: 0 };
  const reads = [];
  const native = {
    position: synced,
    handle: 10,
    doesExist: () => true,
    getCoords(alive) {
      reads.push([this.handle, alive]);
      return live;
    },
  };
  const object = new RageObject({ mpEntity: native });
  const expectPosition = (expected) => {
    const pos = object.position;
    assert.equal(typeof pos.distanceTo, "function");
    assert.deepEqual([pos.x, pos.y, pos.z], [expected.x, expected.y, expected.z]);
  };
  expectPosition(live);
  live = { x: 45, y: 12, z: -3 };
  expectPosition(live);
  native.handle = 0;
  expectPosition(synced);
  native.handle = 25;
  expectPosition(live);
  assert.deepEqual(reads, [
    [10, true],
    [10, true],
    [25, true],
  ]);
});

test("an unavailable game entity or an invalid native read uses the synced coordinates", () => {
  const synced = { x: 7, y: 8, z: 9 };
  const native = { handle: 10, position: synced, doesExist: () => false, getCoords: () => ({ x: 0, y: 0, z: 0 }) };
  const object = new RageObject({ mpEntity: native });
  const expectSynced = () => {
    const { x, y, z } = object.position;
    assert.deepEqual({ x, y, z }, synced);
  };
  expectSynced();
  native.doesExist = () => true;
  native.getCoords = () => {
    throw Error("streamed out");
  };
  expectSynced();
  for (const result of [undefined, { x: NaN, y: 8, z: 9 }]) {
    native.getCoords = () => result;
    expectSynced();
  }
  Object.defineProperty(native, "handle", {
    get() {
      throw Error("handle released");
    },
  });
  expectSynced();
});
