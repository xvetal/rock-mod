const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("the server, client and shared entry points agree on the readonly world map", () => {
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--skipLibCheck",
      "--module",
      "NodeNext",
      require.resolve("../test-support/world-map.ts"),
    ],
    { stdio: "inherit" },
  );
});

test("both managers return the native map without caching a host or confusing it with waypoints", async (t) => {
  const server = await require("rock-mod").RockMod.create({ multiplayer: "RockSandbox" });
  const { RockMod } = await loadClientModule(require.resolve("rock-mod/client"));
  const client = await RockMod.create({ multiplayer: "RockSandbox" });
  t.after(() => delete globalThis.rockSandbox);

  const navigation = { getWaypoint: () => null };
  for (const map of [
    Object.freeze({ id: "playground", variant: null, name: "Rock Sandbox", contentHash: "ab".repeat(32) }),
    Object.freeze({ id: "gta-sa", variant: "night", name: "Rock Sandbox", contentHash: "cd".repeat(32) }),
    Object.freeze({ id: null, variant: null, name: "Rock Sandbox", contentHash: "ef".repeat(32) }),
    null,
  ]) {
    globalThis.rockSandbox = { world: Object.freeze({ map }), map: navigation };
    for (const sdk of [server, client]) {
      assert.equal(sdk.world.map, map);
      assert.equal(Reflect.set(sdk.world, "map", navigation), false);
    }
  }

  for (const host of [{ map: navigation }, { world: {} }]) {
    globalThis.rockSandbox = host;
    assert.throws(() => server.world.map, /RockSandbox:server.*\.map: not implemented/);
    assert.throws(() => client.world.map, /RockSandbox:client.*\.map: not implemented/);
  }

  const error = new Error("native read failed");
  globalThis.rockSandbox = {
    world: {
      get map() {
        throw error;
      },
    },
  };
  for (const sdk of [server, client]) {
    assert.throws(
      () => sdk.world.map,
      (caught) => caught === error,
    );
  }
});

test("other server adapters do not invent a project or read RockSandbox globals", () => {
  const { MockWorldManager } = require("../dist/server/world/mock/MockWorldManager");
  const { AltVWorldManager } = require("../dist/server/world/altv/AltVWorldManager");
  const { RageWorldManager } = require("../dist/server/world/ragemp/RageWorldManager");
  const { VIMPWorldManager } = require("../dist/server/world/vimp/VIMPWorldManager");
  for (const Adapter of [MockWorldManager, AltVWorldManager, RageWorldManager, VIMPWorldManager]) {
    assert.equal(new Adapter().map, null);
  }
});
