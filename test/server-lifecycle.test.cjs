const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createServerLifecycle } = require("../dist/server/lifecycle");

test("a platform without a readiness call accepts the first signal and refuses repeats", () => {
  const lifecycle = createServerLifecycle();
  assert.equal(lifecycle.markReady(), true);
  assert.equal(lifecycle.markReady(), false);
});

test("the platform readiness call runs once and its answer is returned", () => {
  let calls = 0;
  const lifecycle = createServerLifecycle(() => {
    calls += 1;
    return true;
  });
  assert.equal(lifecycle.markReady(), true);
  assert.equal(lifecycle.markReady(), false);
  assert.equal(calls, 1);
});

test("a refusal from the platform is passed through", () => {
  const lifecycle = createServerLifecycle(() => false);
  assert.equal(lifecycle.markReady(), false);
});
