const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

let VIMPGraphicsManager;
before(async () => {
  ({ VIMPGraphicsManager } = await loadClientModule(
    require.resolve("../dist/client/game/vimp/graphics/VIMPGraphicsManager"),
  ));
});

function useVimp(t, textures) {
  const previous = global.vimp;
  global.vimp = { textures };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  return new VIMPGraphicsManager();
}

test("a failed dictionary claim can be retried by the same graphics manager", (t) => {
  const bytes = Uint8Array.of(137, 80, 78, 71);
  let ready = false;
  let claimed = false;
  let uploads = 0;
  const graphics = useVimp(t, {
    diagnose: () => ({ engineReady: true }),
    createTxd(name) {
      assert.equal(name, "hud");
      if (!ready) throw new Error("engine not ready");
      claimed = true;
      return { created: false, claimed: true };
    },
    createTextureFromPng(dict, name, data) {
      assert.equal(claimed, true);
      assert.deepEqual([dict, name, data], ["hud", "icon", bytes]);
      return { created: uploads++ === 0, width: 16, height: 32 };
    },
  });
  assert.equal(graphics.supportsRuntimeTextures, true);
  assert.throws(() => graphics.createRuntimeTexture("hud", "icon", bytes), /engine not ready/);
  ready = true;
  assert.deepEqual(graphics.createRuntimeTexture("hud", "icon", bytes), { created: true, width: 16, height: 32 });
  assert.deepEqual(graphics.createRuntimeTexture("hud", "icon", bytes), { created: false, width: 16, height: 32 });
});

test("incomplete texture bindings are reported as unavailable", (t) => {
  const graphics = useVimp(t, { createTxd() {} });
  assert.equal(graphics.supportsRuntimeTextures, false);
  assert.throws(() => graphics.createRuntimeTexture("hud", "icon", new Uint8Array()), /not supported/);
});

test("a client with texture bindings but an unsupported engine can use the fallback", (t) => {
  let diagnostics = 0;
  const graphics = useVimp(t, {
    diagnose() {
      diagnostics++;
      return { engineReady: false };
    },
    createTxd() {},
    createTextureFromPng() {},
  });
  assert.equal(graphics.supportsRuntimeTextures, false);
  assert.equal(graphics.supportsRuntimeTextures, false);
  assert.equal(diagnostics, 1);
});

test("world sprites, anchored text and screen text draw in order within one callback", (t) => {
  const graphics = useVimp(t);
  const pending = [];
  const seen = [];
  let origin = "screen";
  function flush() {
    for (const draw of pending.splice(0)) draw();
  }
  vimp.natives = {
    misc: {
      getFrameCount() {
        flush();
        return 1;
      },
    },
    graphics: {
      setDrawOrigin: (x, y, z) =>
        pending.push(() => {
          origin = [x, y, z];
        }),
      clearDrawOrigin: () =>
        pending.push(() => {
          origin = "screen";
        }),
      drawSprite: (...args) => pending.push(() => seen.push(["sprite", origin, args])),
    },
  };
  vimp.graphics = { drawText: (text) => seen.push([text, origin]) };
  const position = { x: 0, y: 0 };
  graphics.setDrawOrigin({ x: 1, y: 2, z: 3 });
  graphics.drawSprite("hud", "icon", { position, width: 0.1, height: 0.2, color: { r: 0, g: 100, b: 200, a: 0 } });
  graphics.drawText("anchored", position);
  graphics.clearDrawOrigin();
  graphics.drawText("overlay", position);
  flush();
  assert.deepEqual(seen, [
    ["sprite", [1, 2, 3], ["hud", "icon", 0, 0, 0.1, 0.2, 0, 0, 100, 200, 0, false, 0]],
    ["anchored", [1, 2, 3]],
    ["overlay", "screen"],
  ]);
});
