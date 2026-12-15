// Page side of the CEF bridge against the game client protocol; the native host and the client are faked,
// the client half mirrors how it parses envelopes and builds dispatch strings, so strings run as in game.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const uiRoot = path.resolve(__dirname, "../src/ui");

// Default RPC timers (10 s) must not keep the test process alive; short test timeouts still fire.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => {
  const timer = realSetTimeout(fn, ms, ...rest);
  if (ms >= 1000) timer.unref?.();
  return timer;
};

function loadTs(entry) {
  const cache = new Map();
  function load(file) {
    if (!file.endsWith(".ts")) file += ".ts";
    if (cache.has(file)) return cache.get(file).exports;
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const mod = { exports: {} };
    cache.set(file, mod);
    const localRequire = (request) => load(path.resolve(path.dirname(file), request));
    vm.runInThisContext(`(function(exports, require, module) {${code}\n})`, { filename: file })(
      mod.exports,
      localRequire,
      mod,
    );
    return mod.exports;
  }
  return load(entry);
}
const ui = loadTs(path.join(uiRoot, "index.ts"));
const clientPage = loadTs(path.resolve(__dirname, "../src/client/game/common/browser/UiPageBridge.ts"));
const clientProtocol = loadTs(path.resolve(__dirname, "../src/client/game/common/browser/uiPageProtocol.ts"));

// ---- Page environment ----
const listeners = new Map();
function resetWindow() {
  listeners.clear();
  globalThis.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  };
  globalThis.removeEventListener = (type, fn) => listeners.get(type)?.delete(fn);
  for (const key of [
    "__receive_client_event",
    "__receive_server_event",
    "__proceed_rpc",
    "__rockSandboxUiDispatch",
    "rockSandboxUI",
    "mp",
    "vimp",
  ]) {
    delete globalThis[key];
  }
}
const pagehide = () => {
  for (const fn of [...(listeners.get("pagehide") ?? [])]) fn({});
};
const tick = () => new Promise((resolve) => globalThis.setImmediate(resolve));

// ---- Game client side (mirror of its RockSandbox UI bridge) ----
function clientDecode(value) {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
function clientReceive([channel, payload, document]) {
  const parsed = clientDecode(payload);
  if (!parsed || typeof parsed !== "object" || typeof parsed.eventName !== "string" || !Array.isArray(parsed.args)) {
    throw new Error("Invalid UI event envelope");
  }
  return { channel, document, eventName: parsed.eventName, args: parsed.args };
}
function clientFinish(id, response) {
  if (typeof id !== "string") return { ignored: true };
  const payload = clientDecode(response);
  if (!payload || typeof payload !== "object") throw new Error("Invalid RPC response");
  if ("error" in payload && payload.error) {
    const error = payload.error;
    return { error: typeof error === "object" && "message" in error ? String(error.message) : String(error) };
  }
  return { result: "result" in payload ? payload.result : undefined };
}
function clientDeliver(document, target, args) {
  const serialized = args.map((arg) => JSON.stringify(arg) ?? "undefined").join(",");
  vm.runInThisContext(
    `globalThis.__rockSandboxUiDispatch(${JSON.stringify(document)},${JSON.stringify(target)}${serialized ? "," + serialized : ""});`,
  );
}

function setupRock(options) {
  resetWindow();
  const sent = [];
  globalThis.rockSandboxUI = { emitClient: (...args) => sent.push(args) };
  const bridge = new ui.RockSandboxUiBridge(options);
  return { bridge, sent, document: sent[0][1] };
}

test("platform detection follows the injected page API", () => {
  resetWindow();
  assert.equal(ui.detectUiPlatform(), null);
  globalThis.mp = { trigger() {} };
  assert.equal(ui.detectUiPlatform(), "ragemp");
  globalThis.vimp = { emitClient() {} };
  assert.equal(ui.detectUiPlatform(), "vimp");
  globalThis.rockSandboxUI = { emitClient() {} };
  assert.equal(ui.detectUiPlatform(), "rock-sandbox");
  resetWindow();
});

test("RockSandbox: document announcement and envelope", () => {
  const { bridge, sent, document } = setupRock();
  assert.deepEqual(sent[0], ["gamemod:ui:document", document]);
  assert.ok(typeof document === "string" && document.length > 0 && document.length <= 128);
  bridge.emitClientEvent("hud:open", 5, { a: 1 });
  assert.deepEqual(sent[1], [
    "api:client:event:emit",
    JSON.stringify({ eventName: "hud:open", args: [5, { a: 1 }] }),
    document,
  ]);
  bridge.emitServerEvent("srv:do", { a: 1 }, 2);
  const server = clientReceive(sent[2]);
  assert.deepEqual([server.channel, server.eventName, server.args], ["api:server:event:emit", "srv:do", [{ a: 1 }, 2]]);
  resetWindow();
  assert.throws(() => new ui.RockSandboxUiBridge(), /rockSandboxUI/);
});

test("RockSandbox: client/server events and hotkeys reach page handlers", () => {
  const { bridge, document } = setupRock();
  const got = [];
  bridge.onClient("c:evt", (...a) => got.push(["client", ...a]));
  bridge.onServer("s:evt", (...a) => got.push(["server", ...a]));
  clientDeliver(document, "client", ["c:evt", 1, { x: "y" }]);
  clientDeliver(document, "server", ["s:evt", 7]);
  const hotkeys = [];
  const off = bridge.onHotkeyReleased((key) => hotkeys.push(key));
  clientDeliver(document, "hotkey", ["F2"]);
  off();
  clientDeliver(document, "hotkey", ["F3"]);
  assert.deepEqual(hotkeys, ["F2"]);
  assert.throws(() => clientDeliver(document, "hotkey", [42]), /Invalid native hotkey/);
  assert.deepEqual(got, [
    ["client", 1, { x: "y" }],
    ["server", 7],
  ]);
});

test("outgoing RPC: numeric ids, string ids accepted, refusal becomes UiRpcError, late answers ignored", async () => {
  const { bridge, sent, document } = setupRock();
  const p0 = bridge.callClientRPC("cli.m", { a: 1 }, "x");
  const p1 = bridge.callServerRPC("srv.m");
  const [e0, e1] = [clientReceive(sent[1]), clientReceive(sent[2])];
  assert.equal(e0.eventName, "api:client:rpc:call");
  assert.equal(e1.eventName, "api:server:rpc:call");
  assert.deepEqual(e0.args, [0, "cli.m", '{"a":1}', "x"]);
  assert.deepEqual(e1.args, [1, "srv.m"]);

  clientDeliver(document, "rpc", [0, { ok: true }, undefined]);
  assert.deepEqual(await p0, { ok: true });
  clientDeliver(document, "rpc", ["1", undefined, { message: "no", code: "game.error.no", params: { n: 1 } }]);
  await assert.rejects(p1, (error) => {
    assert.ok(error instanceof ui.UiRpcError);
    assert.deepEqual([error.message, error.code, error.params], ["no", "game.error.no", { n: 1 }]);
    return true;
  });

  const p2 = bridge.callServerRPC("srv.m2");
  clientDeliver(document, "rpc", ["2", 42, undefined]);
  assert.equal(await p2, 42);
  clientDeliver(document, "rpc", [99, "late", undefined]);
  clientDeliver(document, "rpc", [2, "duplicate", undefined]);
});

test("outgoing RPC: timeout and refusal hooks shape the rejection", async () => {
  const { bridge, document } = setupRock({
    rpcTimeoutMs: 5,
    rpcError: (payload) => payload,
    rpcTimeout: () => "Timeout",
  });
  const refused = bridge.callServerRPC("a");
  clientDeliver(document, "rpc", [0, undefined, { message: "raw", code: "x" }]);
  await assert.rejects(refused, (error) => error.code === "x" && !(error instanceof Error));
  await assert.rejects(bridge.callServerRPC("b"), (error) => error === "Timeout");
  // An answer after the timeout is expected and ignored.
  clientDeliver(document, "rpc", [1, "late", undefined]);

  const fallback = setupRock({ rpcTimeoutMs: 5 });
  await assert.rejects(fallback.bridge.callClientRPC("c"), (error) => error.name === "RpcTimeoutError");
});

test("arguments that cannot be serialized reject the call instead of throwing", async () => {
  const { bridge, sent } = setupRock();
  const circular = {};
  circular.self = circular;
  await assert.rejects(bridge.callClientRPC("m", circular), /circular|cyclic/i);
  await assert.rejects(bridge.callClientRPC("m", 1n), /BigInt/i);
  assert.equal(sent.length, 1);
});

test("incoming RPC: sync, async and failing handlers answer with the protocol shape", async () => {
  const { bridge, sent, document } = setupRock();
  bridge.onClientRPC("sync", (a, b) => Number(a) + Number(b));
  bridge.onClientRPC("async", async (a) => {
    await tick();
    return { got: a };
  });
  bridge.onClientRPC("boom", () => {
    throw new Error("bad");
  });
  bridge.onClientRPC("boomAsync", async () => {
    throw new Error("async bad");
  });
  bridge.onClientRPC("boomString", () => {
    throw "plain string";
  });
  bridge.onClientRPC("boomNull", () => {
    throw null;
  });
  assert.throws(() => bridge.onClientRPC("sync", () => 0), /already exists/);
  const request = (requestId, method, params) =>
    clientDeliver(document, "client", ["rpc:request", { from: "client", requestId, method, params }]);

  request("r1", "sync", ["2", "3"]);
  request("r2", "async", [{ v: 1 }]);
  request("r3", "boom", []);
  request("r4", "boomAsync", []);
  request("r5", "boomString", []);
  request("r6", "boomNull", []);
  request("r7", "missing", []);
  await tick();
  await tick();

  const responses = sent
    .slice(1)
    .map((message) => clientReceive(message))
    .filter((e) => e.eventName === "rpc:response");
  assert.equal(responses.length, 7);
  const finished = Object.fromEntries(responses.map((e) => [e.args[0], clientFinish(e.args[0], e.args[1])]));
  assert.deepEqual(finished.r1, { result: 5 });
  // An async handler answers with its value, not with a serialized Promise.
  assert.deepEqual(finished.r2, { result: { got: { v: 1 } } });
  assert.deepEqual(finished.r3, { error: "bad" });
  assert.deepEqual(finished.r4, { error: "async bad" });
  assert.deepEqual(finished.r5, { error: "plain string" });
  assert.deepEqual(finished.r6, { error: "null" });
  assert.deepEqual(finished.r7, { error: "Method missing not found" });
  assert.deepEqual(responses.find((e) => e.args[0] === "r1").args[1], { result: 5 });
});

test("RockSandbox: dispatch for another document is ignored", async () => {
  const { bridge, sent, document } = setupRock();
  const got = [];
  bridge.onClient("c:evt", () => got.push("client"));
  bridge.onClientRPC("m", () => "x");
  const pending = bridge.callServerRPC("srv.m");
  const stale = document + "-old";
  clientDeliver(stale, "client", ["c:evt"]);
  clientDeliver(stale, "rpc", [0, "foreign", undefined]);
  clientDeliver(stale, "client", ["rpc:request", { from: "client", requestId: "r", method: "m", params: [] }]);
  await tick();
  assert.deepEqual(got, []);
  assert.equal(sent.length, 2);
  clientDeliver(document, "rpc", [0, "own", undefined]);
  assert.equal(await pending, "own");
});

test("RockSandbox: pagehide rejects pending calls, retires once and refuses further traffic", async () => {
  const { bridge, sent, document } = setupRock();
  let release;
  bridge.onClientRPC("late", () => new Promise((resolve) => (release = resolve)));
  const pending = bridge.callServerRPC("srv.m");
  clientDeliver(document, "client", ["rpc:request", { from: "client", requestId: "r1", method: "late", params: [] }]);
  await tick();
  const before = sent.length;

  pagehide();
  await assert.rejects(pending, /retired/);
  assert.deepEqual(sent.slice(before), [["gamemod:ui:retired", document]]);
  pagehide();
  assert.equal(sent.length, before + 1);
  assert.equal(listeners.get("pagehide").size, 0);

  release("too late");
  await tick();
  assert.equal(sent.length, before + 1);
  await assert.rejects(bridge.callServerRPC("x"), /closed/);
  assert.throws(() => bridge.emitClientEvent("e"), /closed/);
  assert.equal(sent.length, before + 1);
});

const pageHosts = [
  [ui.RageUiBridge, "mp", "trigger"],
  [ui.VimpUiBridge, "vimp", "emitClient"],
];

test("RAGE:MP and VIMP: same protocol over mp.trigger and vimp.emitClient", async () => {
  for (const [Bridge, host, key] of pageHosts) {
    resetWindow();
    const calls = [];
    globalThis[host] = { [key]: (...args) => calls.push(args) };
    const bridge = new Bridge();
    bridge.onServerRPC("sum", (a, b) => a + b);
    globalThis.__receive_client_event("rpc:request", {
      from: "server",
      requestId: "req-1",
      method: "sum",
      params: [1, 2],
    });
    await tick();
    assert.deepEqual(calls[0], [
      "api:client:event:emit",
      JSON.stringify({ eventName: "rpc:response", args: ["req-1", { result: 3 }] }),
    ]);
    bridge.emitServerEvent("s", 1);
    assert.deepEqual(calls[1], ["api:server:event:emit", JSON.stringify({ eventName: "s", args: [1] })]);

    const call = bridge.callServerRPC("m", 1);
    assert.deepEqual(JSON.parse(calls[2][1]), { eventName: "api:server:rpc:call", args: [0, "m", 1] });
    // The game client passes the id as a quoted string.
    globalThis.__proceed_rpc("0", "ok", undefined);
    assert.equal(await call, "ok");

    const got = [];
    const handler = (v) => got.push(v);
    bridge.onServer("push", handler);
    globalThis.__receive_server_event("push", 1);
    bridge.offServer("push", handler);
    globalThis.__receive_server_event("push", 2);
    assert.deepEqual(got, [1]);
  }
  resetWindow();
});

test("client and page halves agree on channels and page globals", () => {
  assert.deepEqual({ ...clientProtocol.UI_PAGE_CHANNEL }, { ...ui.UiBridgeChannel });
  resetWindow();
  globalThis.vimp = { emitClient() {} };
  new ui.VimpUiBridge();
  for (const name of Object.values(clientProtocol.UI_PAGE_GLOBAL))
    assert.equal(typeof globalThis[name], "function", name);
  resetWindow();
});

for (const [Bridge, host, key] of pageHosts) {
  test(`${host}.${key}: page RPC forwards every argument in order to client and server handlers`, async (t) => {
    resetWindow();
    t.after(resetWindow);
    const handlers = {};
    globalThis[host] = { [key]: (channel, payload) => handlers[channel](payload) };
    const page = new Bridge({ rpcTimeoutMs: 100 });
    const client = new clientPage.UiPageBridge(
      { execute: (code) => vm.runInThisContext(code) },
      { onInternal: (map) => Object.assign(handlers, map) },
    );
    client.onRpcCall((target, id, method, ...params) => client.settleRpc(id, [target, method, ...params], undefined));

    const replies = await Promise.all([
      page.callClientRPC("mix", 12, "two", { a: 3 }, false),
      page.callServerRPC("size", 0, true, ["a", "b"], ""),
    ]);
    assert.deepEqual(replies, [
      ["client", "mix", 12, "two", '{"a":3}', false],
      ["server", "size", 0, true, '["a","b"]', ""],
    ]);
  });
}

test("RAGE:MP and VIMP: game client UiPageBridge against the page bridge", async () => {
  for (const [Bridge, host, key] of pageHosts) {
    resetWindow();
    const clientHandlers = {};
    const events = { onInternal: (map) => Object.assign(clientHandlers, map) };
    const executed = [];
    const browser = {
      execute: (code) => {
        executed.push(code);
        vm.runInThisContext(code);
      },
    };
    globalThis[host] = { [key]: (channel, payload) => clientHandlers[channel]?.(payload) };
    const page = new Bridge({ rpcTimeoutMs: 50 });
    const client = new clientPage.UiPageBridge(browser, events);

    const fromPage = [];
    const rpcCalls = [];
    const rpcAnswers = [];
    client.onEvent((target, eventName, args) => fromPage.push([target, eventName, args]));
    client.onRpcCall((target, requestId, method, params) => rpcCalls.push([target, requestId, method, params]));
    const off = client.onRpcResponse((requestId, response) => rpcAnswers.push([requestId, response]));

    // Game -> page events, including quotes, undefined and nested objects.
    const got = [];
    page.onClient("c:evt", (...a) => got.push(["client", ...a]));
    page.onServer("s:evt", (...a) => got.push(["server", ...a]));
    client.emit("client", "c:evt", ['it\'s "q"', { a: [1, null] }, undefined, 7, true]);
    client.emit("server", "s:evt", []);
    assert.deepEqual(got, [["client", 'it\'s "q"', { a: [1, null] }, undefined, 7, true], ["server"]]);

    // Page -> game events.
    page.emitClientEvent("ui:ready", 1, { b: 2 });
    page.emitServerEvent("srv:do", "x");
    assert.deepEqual(fromPage, [
      ["client", "ui:ready", [1, { b: 2 }]],
      ["server", "srv:do", ["x"]],
    ]);

    // Page RPC -> game, answered through settleRpc.
    const toServer = page.callServerRPC("srv.m", { p: 1 });
    const toClient = page.callClientRPC("cli.m");
    assert.deepEqual(rpcCalls, [
      ["server", "0", "srv.m", '{"p":1}'],
      ["client", "1", "cli.m", undefined],
    ]);
    client.settleRpc("0", { ok: 1 }, undefined);
    client.settleRpc("1", undefined, { message: "no", code: "game.error.no" });
    assert.deepEqual(await toServer, { ok: 1 });
    await assert.rejects(toClient, (error) => error instanceof ui.UiRpcError && error.code === "game.error.no");

    // Game RPC -> page, answered through onRpcResponse; RPC traffic never reaches onEvent.
    // The game sends one JSON-serialized parameter, as the core RPC caller does.
    page.onServerRPC("sum", ({ a, b }) => a + b);
    client.requestRpc({ from: "server", requestId: "req-1", method: "sum", params: JSON.stringify({ a: 1, b: 2 }) });
    client.requestRpc({ from: "client", requestId: "req-2", method: "missing" });
    await tick();
    assert.deepEqual(
      [...rpcAnswers].sort(([a], [b]) => a.localeCompare(b)),
      [
        ["req-1", { result: 3 }],
        ["req-2", { error: { message: "Method missing not found" } }],
      ],
    );
    off();
    client.requestRpc({ from: "server", requestId: "req-3", method: "sum", params: JSON.stringify({ a: 2, b: 2 }) });
    await tick();
    assert.equal(rpcAnswers.length, 2);
    assert.equal(fromPage.length, 2);
    assert.ok(executed.every((code) => /^__(receive_client_event|receive_server_event|proceed_rpc)\(/.test(code)));

    // A malformed envelope is reported and dropped.
    const warn = console.warn;
    const warnings = [];
    console.warn = (...a) => warnings.push(a);
    clientHandlers["api:client:event:emit"]("{not json");
    console.warn = warn;
    assert.equal(warnings.length, 1);
    assert.equal(fromPage.length, 2);
  }
  resetWindow();
});
