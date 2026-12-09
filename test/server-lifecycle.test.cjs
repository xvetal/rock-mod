const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createServerLifecycle } = require("../dist/server/lifecycle");
const { RockMod } = require("../dist/server/RockMod");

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
  let calls = 0;
  const lifecycle = createServerLifecycle(() => {
    calls++;
    return false;
  });
  assert.equal(lifecycle.markReady(), false);
  assert.equal(lifecycle.markReady(), false);
  assert.equal(calls, 1);
});

test("a thrown readiness signal can be retried without signalling twice during re-entry", () => {
  let calls = 0;
  const lifecycle = createServerLifecycle(() => {
    calls++;
    assert.equal(lifecycle.markReady(), false);
    if (calls === 1) throw Error("platform not ready");
    return true;
  });
  assert.throws(() => lifecycle.markReady(), /platform not ready/);
  assert.equal(lifecycle.markReady(), true);
  assert.equal(lifecycle.markReady(), false);
  assert.equal(calls, 2);
});
test("a platform without a graceful stop refuses stopping handlers", () => {
  const lifecycle = createServerLifecycle();
  assert.equal(
    lifecycle.onStopping(() => {}),
    false,
  );
});

test("stopping handlers are passed to the platform unchanged", () => {
  const subscribed = [];
  const lifecycle = createServerLifecycle(
    () => true,
    (handler) => subscribed.push(handler),
  );
  const first = async () => {};
  const second = () => {};
  assert.equal(lifecycle.onStopping(first), true);
  assert.equal(lifecycle.onStopping(second), true);
  assert.deepEqual(subscribed, [first, second]);
});

test("the public Mock server is ready only when the application signals it", async () => {
  const server = await RockMod.create({ multiplayer: "Mock" });
  assert.equal(server.markReady(), true);
  assert.equal(server.markReady(), false);
  assert.equal(
    server.onStopping(() => {}),
    false,
  );
});
