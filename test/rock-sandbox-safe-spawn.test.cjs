const assert = require("node:assert/strict");
const { test } = require("node:test");
const { wrapPlayer } = require("../dist/server/entities/rock-sandbox/player/RockSandboxPlayer");
const { RockModVector3D } = require("rock-mod");

test("live moves preserve the native return handle and convert both published positions", async () => {
  let current = true;
  const receipt = {
    position: { x: 2, y: 1.5, z: 7 },
    isCurrent() {
      assert.equal(this, receipt);
      return current;
    },
    returnSafe(...args) {
      assert.equal(this, receipt);
      assert.deepEqual(args, []);
      if (!current) return Promise.resolve(null);
      current = false;
      return Promise.resolve({ x: 8, y: 0.92, z: -6 });
    },
  };
  const native = {
    spawnSafe: assert.fail,
    setPosition: assert.fail,
    moveSafe(id, radius) {
      assert.equal(this, native);
      if (typeof id !== "number") throw new Error("invalid anchor");
      assert.equal(radius, 4);
      return Promise.resolve(id === 42 ? receipt : null);
    },
  };
  const { moveSafe } = wrapPlayer(native);
  assert.throws(() => moveSafe("42", 4), /invalid anchor/);
  assert.equal(await moveSafe(43, 4), null);
  const move = await moveSafe(42, 4);
  assert.ok(Object.isFrozen(move));
  assert.deepEqual(move.position, new RockModVector3D(2, -7, 1.5));
  assert.equal(move.isCurrent(), true);
  assert.deepEqual(await move.returnSafe(), new RockModVector3D(8, 6, 0.92));
  assert.equal(move.isCurrent(), false);
  assert.equal(await move.returnSafe(), null);
  assert.equal(wrapPlayer({ spawnSafe: assert.fail, setPosition: assert.fail }).moveSafe, undefined);
});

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

test("dead restoration uses only the native restore command and returns the chosen SDK centre", async () => {
  const native = {
    spawn: assert.fail,
    spawnSafe: assert.fail,
    setHealth: assert.fail,
    setAutoRespawn: assert.fail,
    restoreDeadSafe(point, dimension, radius) {
      assert.equal(this, native);
      assert.deepEqual(point, { x: 10.5, y: 1.5, z: 17 });
      assert.equal(dimension, 0xffffffff);
      return Promise.resolve(radius === 0 ? null : { x: 11.5, y: 0.92, z: 17 });
    },
  };
  const { restoreDeadSafe } = wrapPlayer(native);
  const saved = new RockModVector3D(10.5, -17, 1.5);
  assert.equal(await restoreDeadSafe(saved, 0xffffffff, 0), null);
  assert.deepEqual(await restoreDeadSafe(saved, 0xffffffff, 1), new RockModVector3D(11.5, -17, 0.92));
});

test("dead restoration is optional and preserves synchronous errors and promise rejections", async () => {
  assert.equal(wrapPlayer({ spawnSafe: assert.fail, setHealth: assert.fail }).restoreDeadSafe, undefined);
  const invalid = new TypeError("invalid point");
  const failure = new Error("host failure");
  const player = wrapPlayer({
    restoreDeadSafe(point) {
      if (point === null || point.z === "5") throw invalid;
      return Promise.reject(failure);
    },
  });
  assert.equal(player.spawnSafe, undefined);
  assert.throws(
    () => player.restoreDeadSafe(null, 0, 0),
    (error) => error === invalid,
  );
  assert.throws(
    () => player.restoreDeadSafe({ x: 1, y: "5", z: 2 }, 0, 0),
    (error) => error === invalid,
  );
  await assert.rejects(player.restoreDeadSafe(new RockModVector3D(1, 2, 3), 0, 0), (error) => error === failure);
});
