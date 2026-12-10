// RAGE native overrides answer vector and pointer natives in the VIMP tuple shape; `mp` is faked.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const file = path.resolve(__dirname, "../src/client/game/ragemp/native/RageNativeOverrides.ts");
const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
  fileName: file,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mod = { exports: {} };
vm.runInThisContext(`(function(exports, require, module) {${code}\n})`, { filename: file })(mod.exports, require, mod);
const { RAGE_NATIVE_OVERRIDES } = mod.exports;

const CAM_COORD = "0x14d6f5678d8f1b37";
const CAM_ROT = "0x837765a25378f0bb";
const SCREEN_RESOLUTION = "0x888d57e407e63624";
const noInvoke = () => assert.fail("plain invoke must not be used");

function withMp(mp, fn) {
  globalThis.mp = mp;
  try {
    fn();
  } finally {
    delete globalThis.mp;
  }
}

test("gameplay camera coord and rotation come back as [x, y, z]", () => {
  let order;
  withMp(
    {
      game: {
        cam: {
          getGameplayCamCoord: () => ({ x: 1.5, y: -2, z: 30 }),
          getGameplayCamRot: (o) => ((order = o), { x: -10, y: 0, z: 90 }),
        },
      },
    },
    () => {
      assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_COORD]([], noInvoke), [1.5, -2, 30]);
      assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_ROT]([2], noInvoke), [-10, 0, 90]);
      assert.equal(order, 2);
    },
  );
});

test("gameplay camera falls back to mp.cameras.gameplay, then to zeros", () => {
  withMp(
    { game: {}, cameras: { gameplay: { getCoord: () => ({ x: 4, y: 5, z: 6 }), getRot: () => [7, 8, 9] } } },
    () => {
      assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_COORD]([], noInvoke), [4, 5, 6]);
      assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_ROT]([2], noInvoke), [7, 8, 9]);
    },
  );
  withMp({ game: {} }, () => {
    assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_COORD]([], noInvoke), [0, 0, 0]);
    assert.deepEqual(RAGE_NATIVE_OVERRIDES[CAM_ROT]([2], noInvoke), [0, 0, 0]);
  });
});

test("screen resolution comes back as [width, height]", () => {
  withMp({ game: { graphics: { getScreenResolution: () => ({ x: 1280, y: 720 }) } } }, () => {
    assert.deepEqual(RAGE_NATIVE_OVERRIDES[SCREEN_RESOLUTION]([], noInvoke), [1280, 720]);
  });
  withMp({ game: {} }, () => {
    assert.deepEqual(RAGE_NATIVE_OVERRIDES[SCREEN_RESOLUTION]([], noInvoke), [0, 0]);
  });
});
