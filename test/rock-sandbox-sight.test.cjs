"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { wrapPlayer } = require("../dist/server/entities/rock-sandbox/player/RockSandboxPlayer");

test("sight delegates the exact native pair and returns the original promise", async () => {
  const target = {
    get id() {
      assert.fail("do not look up a replacement by ID");
    },
    get position() {
      assert.fail("the server chooses both endpoints");
    },
  };
  let pending;
  const observer = {
    checkLineOfSight(other, distance) {
      assert.equal(this, observer);
      assert.equal(other, target);
      assert.equal(distance, 2.75);
      return pending;
    },
  };
  const { checkLineOfSight } = wrapPlayer(observer);
  for (const status of ["visible", "blocked", "ineligible", "unavailable"]) {
    pending = Promise.resolve(status);
    const result = checkLineOfSight(wrapPlayer(target), 2.75);
    assert.equal(result, pending);
    assert.equal(await result, status);
  }
});

test("sight is optional and rejects foreign handles without consulting the host", () => {
  assert.equal(wrapPlayer({ spawnSafe: assert.fail, restoreDeadSafe: assert.fail }).checkLineOfSight, undefined);
  const player = wrapPlayer({ checkLineOfSight: assert.fail });
  for (const target of [null, undefined, 7, { id: 7 }, { _nativePlayer: {} }]) {
    assert.throws(() => player.checkLineOfSight(target, 3), TypeError);
  }
});

test("sight preserves synchronous errors, range input and async failures", async () => {
  const invalid = new TypeError("invalid distance");
  const failure = new Error("host failure");
  const player = wrapPlayer({
    checkLineOfSight(other, distance) {
      if (distance === "3") throw invalid;
      return Promise.reject(failure);
    },
  });
  const target = wrapPlayer({});
  assert.throws(
    () => player.checkLineOfSight(target, "3"),
    (error) => error === invalid,
  );
  await assert.rejects(player.checkLineOfSight(target, 3), (error) => error === failure);
});
