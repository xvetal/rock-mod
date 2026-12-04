const assert = require("node:assert/strict");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("VIMP returns a native float with or without additional output parameters", async (t) => {
  const { VIMPNativeCallerManager } = await loadClientModule(
    require.resolve("../dist/client/game/vimp/native/VIMPNativeCallerManager"),
  );
  const native = new VIMPNativeCallerManager();
  const previous = global.vimp;
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  global.vimp = {
    natives: {
      getByHash(hash) {
        if (hash === "0x3A6867B4845BEDA2") return () => -9.0625;
        assert.equal(hash, "0x06610343E73B9727");
        return (key) => {
          assert.equal(key, "speed");
          return { return: 53.875, objectdata: 7 };
        };
      },
    },
  };
  assert.equal(native.callNativeFloat("0x3A6867B4845BEDA2"), -9.0625);
  assert.equal(native.callNativeFloat("0x06610343E73B9727", "speed"), 53.875);
  assert.deepEqual(native.callNative("0x06610343E73B9727", "speed"), [53.875, 7]);
});
