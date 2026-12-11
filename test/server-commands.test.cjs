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
