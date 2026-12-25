const assert = require("node:assert/strict");
const { test } = require("node:test");
const { wrapPlayer } = require("../dist/server/entities/rock-sandbox/player/RockSandboxPlayer");
const { RockModVector3D } = require("rock-mod");

test("safe spawn converts both coordinate frames and waits for the native decision", async () => {
  const native = {
    spawnSafe(point, dimension, radius) {
      assert.equal(this, native);
      assert.equal(dimension, 42);
      assert.equal(radius, 4);
      if (point === null) return Promise.resolve(null);
      assert.deepEqual(point, { x: 2, y: 1.5, z: 7 });
      return Promise.resolve({ x: 3, y: 0.92, z: 8 });
    },
  };
  const player = wrapPlayer(native);
  assert.deepEqual(await player.spawnSafe(new RockModVector3D(2, -7, 1.5), 42, 4), new RockModVector3D(3, -8, 0.92));
  assert.equal(await player.spawnSafe(null, 42, 4), null);
});

test("safe spawn never substitutes ordinary spawn or coerces invalid inputs", () => {
  assert.equal(wrapPlayer({ spawn: assert.fail }).spawnSafe, undefined);
  const player = wrapPlayer({
    spawn: assert.fail,
    spawnSafe(point) {
      assert.equal(point.z, "5");
      throw new Error("invalid coordinate");
    },
  });
  assert.throws(() => player.spawnSafe({ x: 1, y: "5", z: 2 }, 0, 0), /invalid coordinate/);
});
