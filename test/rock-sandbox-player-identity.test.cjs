const assert = require("node:assert/strict");
const { test } = require("node:test");
const { wrapPlayer } = require("../dist/server/entities/rock-sandbox/player/RockSandboxPlayer");

test("RockSandbox delegates IP reads to the original native session", () => {
  const native = { id: 7, ip: "2001:db8::7", isExists: true };
  const player = wrapPlayer(native);
  assert.equal(player.ip, "2001:db8::7");
  native.isExists = false;
  const next = wrapPlayer({ id: 8, ip: "192.0.2.8", isExists: true });
  assert.equal(next.ip, "192.0.2.8");
  assert.equal(player.ip, "2001:db8::7");
});

test("RockSandbox reports no address on hosts without player.ip", () => {
  assert.equal(wrapPlayer({ id: 7 }).ip, "");
});
