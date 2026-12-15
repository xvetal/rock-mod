const assert = require("node:assert/strict");
const { test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

test("RAGE applies GPS colour after enabling the route and skips colour on disable", async () => {
  const { RageBlip } = await loadClientModule(require.resolve("../dist/client/entities/ragemp/blip/RageBlip"));
  const calls = [];
  const mpEntity = {
    setRoute: (value) => calls.push(["route", value]),
    setRouteColour: (value) => calls.push(["colour", value]),
  };
  const blip = new RageBlip({ mpEntity });
  blip.setRoute(true, 0);
  blip.setRoute(false, 4);
  assert.deepEqual(calls, [
    ["route", true],
    ["colour", 0],
    ["route", false],
  ]);
});
