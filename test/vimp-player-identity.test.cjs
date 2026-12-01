const assert = require("node:assert/strict");
const { test } = require("node:test");
const { VIMPPlayer } = require("../dist/server/entities/vimp/player/VIMPPlayer");

test("VIMP exposes the session address and verified hardware ID", () => {
  const player = new VIMPPlayer({ vimpPlayer: { ip: "2001:db8::7", identity: { hwid: "device-7" } } });
  assert.equal(player.ip, "2001:db8::7");
  assert.equal(player.serial, "device-7");

  const bot = new VIMPPlayer({ vimpPlayer: { ip: "", identity: null } });
  assert.equal(bot.ip, "");
  assert.equal(bot.serial, "");
});

test("fractional health keeps a living player alive and leaves a dead player at zero", () => {
  let hp = 42;
  const native = {
    get health() {
      return hp;
    },
    set health(value) {
      hp = Math.trunc(value);
    },
  };
  const player = new VIMPPlayer({ vimpPlayer: native });
  for (const [value, expected] of [
    [0.5, 1],
    [0, 0],
    [0.5, 0],
    [105, 100],
    [-1, 0],
  ]) {
    player.setHealth(value);
    assert.equal(hp, expected);
  }
});
