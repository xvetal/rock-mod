const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createServerCommands } = require("../dist/server/commands");
const { RockSandboxManagersFactory } = require("../dist/server/factories/rock-sandbox/RockSandboxManagersFactory");
const { RockMod } = require("../dist/server/RockMod");

test("a platform that applies commands at once reports every command applied", async () => {
  const commands = createServerCommands();
  assert.equal(commands.queued(), 0n);
  assert.equal(commands.applied(), 0n);
  const server = await RockMod.create({ multiplayer: "Mock" });
  assert.equal(server.commands.applied() >= server.commands.queued(), true);
});

test("RockSandbox commands read the host's sequence on every call", () => {
  const host = { queued: 5n, applied: 3n };
  Reflect.set(globalThis, "rockSandbox", {
    world: { setTimeMode() {}, setWeather() {} },
    on() {},
    queuedCommands: () => host.queued,
    appliedCommands: () => host.applied,
  });
  try {
    const commands = new RockSandboxManagersFactory().createCommands();
    assert.deepEqual([commands.queued(), commands.applied()], [5n, 3n]);
    host.applied = 5n;
    assert.equal(commands.applied(), 5n);
  } finally {
    Reflect.deleteProperty(globalThis, "rockSandbox");
  }
});

test("a RockSandbox snapshot is one native read, in rock-mod coordinates", () => {
  const { RockSandboxPlayer } = require("../dist/server/entities/rock-sandbox/player/RockSandboxPlayer");
  let reads = 0;
  const native = {
    snapshot() {
      reads++;
      return Object.freeze({
        position: Object.freeze({ x: 10, y: 2, z: -3 }),
        heading: 90,
        health: 47,
        isDead: false,
        appliedCommands: 7n,
      });
    },
    get position() {
      throw new Error("a snapshot must not read getters");
    },
  };
  const snapshot = new RockSandboxPlayer(native).snapshot();
  assert.equal(reads, 1);
  assert.deepEqual(snapshot, {
    position: { x: 10, y: 3, z: 2 },
    heading: 90,
    health: 47,
    isDead: false,
    appliedCommands: 7n,
  });
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.position));
});

test("elsewhere a snapshot reads the getters and counts every command applied", () => {
  const { readPlayerSnapshot } = require("../dist/server/entities/common/player/IPlayer");
  const snapshot = readPlayerSnapshot({ position: { x: 1, y: 2, z: 3 }, heading: 4, health: 0, isDead: true });
  assert.deepEqual(snapshot, {
    position: { x: 1, y: 2, z: 3 },
    heading: 4,
    health: 0,
    isDead: true,
    appliedCommands: 0n,
  });
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.position));
});
