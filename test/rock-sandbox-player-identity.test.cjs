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

test("connection security belongs to the original native session, not a player ID or profile", () => {
  const native = { id: 7, profileId: "local", isSecure: true, verifiedId: "18446744073709551615", isExists: true };
  const player = wrapPlayer(native);
  native.isExists = false;
  const next = wrapPlayer({ id: 7, profileId: native.profileId, isSecure: true, verifiedId: null });
  assert.notEqual(next, player);
  assert.equal(next.isSecure, true);
  assert.equal(next.verifiedId, null);
  assert.equal(player.isSecure, true);
  assert.equal(player.verifiedId, native.verifiedId);
  assert.equal(player.socialClub, next.socialClub);
});

test("mock players can simulate encrypted anonymous and verified joins", async () => {
  const { RockMod, RockModTesting } = require("rock-mod");
  await RockMod.create({ multiplayer: "Mock" });
  for (const [options, secure, subject] of [
    [{}, false, null],
    [{ isSecure: true }, true, null],
    [{ isSecure: true, verifiedId: "42" }, true, "42"],
    [{ verifiedId: "42" }, false, null],
  ]) {
    const player = RockModTesting.simulatePlayerConnect(options);
    assert.equal(player.isSecure, secure);
    assert.equal(player.verifiedId, subject);
    RockModTesting.simulatePlayerDisconnect(player);
  }
});

test("other server adapters never claim RockSandbox transport or identity guarantees", (t) => {
  const previous = { AltVShared: global.AltVShared, AltVServer: global.AltVServer };
  global.AltVShared = {};
  global.AltVServer = {};
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete global[key];
      else global[key] = value;
    }
  });
  const { VIMPPlayer } = require("../dist/server/entities/vimp/player/VIMPPlayer");
  const { RagePlayer } = require("../dist/server/entities/ragemp/player/RagePlayer");
  const { AltVPlayer } = require("../dist/server/entities/altv/player/AltVPlayer");
  const native = { socialClub: "profile", socialClubName: "name", identity: { hwid: "device" } };
  for (const player of [
    new VIMPPlayer({ vimpPlayer: native }),
    new RagePlayer({ mpEntity: native }),
    new AltVPlayer({ mpEntity: native }),
  ]) {
    assert.equal(player.isSecure, false);
    assert.equal(player.verifiedId, null);
  }
});
