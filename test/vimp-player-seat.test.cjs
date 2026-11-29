const assert = require("node:assert/strict");
const { test } = require("node:test");
const { VIMPPlayer } = require("../dist/server/entities/vimp/player/VIMPPlayer");

test("quit handlers can read the saved driver and passenger seats after vehicle deletion", () => {
  for (const [nativeSeat, expectedSeat] of [
    [-1, 0],
    [0, 1],
  ]) {
    const snapshot = { seat: nativeSeat, vehicle: { id: 7 } };
    const player = new VIMPPlayer({ vimpPlayer: snapshot });
    assert.equal(player.seat, expectedSeat);

    snapshot.vehicle = null;
    assert.equal(player.seat, expectedSeat);
  }
});

test("an on-foot quit snapshot keeps the no-seat sentinel", () => {
  const player = new VIMPPlayer({ vimpPlayer: { seat: 255, vehicle: null } });
  assert.equal(player.seat, 255);
});
