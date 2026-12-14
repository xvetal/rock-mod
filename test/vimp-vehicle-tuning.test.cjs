const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");
const { VIMPVehicle: ServerVehicle } = require("../dist/server/entities/vimp/vehicle/VIMPVehicle");

let VehiclesManager;
let ClientRockMod;
before(async () => {
  const managers = require.resolve("../dist/client/entities/vimp/vehicle/VIMPVehiclesManager");
  const rockMod = require.resolve("../dist/client/RockMod");
  const bundle = await rollup({
    input: "vehicle-test-entry",
    plugins: [
      {
        name: "vehicle-test-entry",
        resolveId(id) {
          return id === "vehicle-test-entry" ? id : null;
        },
        load(id) {
          if (id === "vehicle-test-entry")
            return (
              "export { VIMPVehiclesManager } from " +
              JSON.stringify(managers) +
              "; export { RockMod } from " +
              JSON.stringify(rockMod)
            );
        },
      },
      nodeResolve(),
      commonjs(),
    ],
  });
  try {
    const { output } = await bundle.generate({ format: "es", inlineDynamicImports: true });
    ({ VIMPVehiclesManager: VehiclesManager, RockMod: ClientRockMod } = await import(
      "data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")
    ));
  } finally {
    await bundle.close();
  }
});

function setup(t, initialMeta = {}, handle = 10, supportsVehicleTuning) {
  const meta = new Map(Object.entries(initialMeta));
  const listeners = new EventEmitter();
  const colours = { pearlescentcolor: 5, wheelcolor: 156 };
  let kit = 65535;
  const raw = {
    id: 2,
    remoteId: 7,
    isRemote: true,
    isExists: true,
    handle,
    neon: { r: 12, g: 34, b: 56 },
    mods: new Map(),
    sides: new Set(),
    windowTint: -1,
    wheelType: 0,
    setWheelType(value) {
      this.wheelType = value;
      this.mods.delete(23);
    },
    setMod(type, index) {
      this.mods.set(type, index);
    },
    toggleMod(type, on) {
      this.mods.set(type, on);
    },
    setWindowTint(value) {
      this.windowTint = value;
    },
    setNeonLightsColour({ r, g, b }) {
      this.neon = { r, g, b };
    },
    setNeonLightEnabled(side, on) {
      if (on) this.sides.add(side);
      else this.sides.delete(side);
    },
    setCustomPrimaryColour({ r, g, b }) {
      this.primary = { r, g, b };
    },
    setExtraColours(pearl, wheel) {
      colours.pearlescentcolor = pearl;
      colours.wheelcolor = wheel;
    },
    setModColor1(_finish, _palette, pearl) {
      assert.equal(kit, 0);
      colours.pearlescentcolor = pearl;
    },
  };
  const previous = global.vimp;
  global.vimp = {
    supportsVehicleTuning,
    on(name, callback) {
      listeners.on(name, callback);
    },
    vehicles: { all: [raw] },
    game: { setVehiclesNoPassengerKey() {} },
    entities: { ENTITY_TYPE: { Vehicle: 2 }, getStreamSyncedMeta: (_type, _id, key) => meta.get(key) },
    natives: {
      entity: { doesEntityExist: (handle) => handle === raw.handle && handle > 0 },
      vehicle: {
        setVehicleIndicatorLights() {},
        getVehicleModKit: () => kit,
        setVehicleModKit: (_handle, value) => {
          kit = value;
        },
        getVehicleExtraColours: () => ({ ...colours }),
        getVehicleNeonColour: () => ({ ...raw.neon }),
        clearVehicleCustomPrimaryColour: () => {
          delete raw.primary;
        },
      },
    },
  };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  function write(key, value) {
    meta.set(key, value);
    listeners.emit("streamSyncedMetaChange", { entityType: 2, entityId: 7, key, newValue: value });
  }
  const serverRaw = {
    getStreamSyncedMeta: (key) => meta.get(key),
    setStreamSyncedMeta: (key, value) => write(key, JSON.parse(JSON.stringify(value))),
  };
  const server = new ServerVehicle({ vimpVehicle: serverRaw, onDestroy() {} });
  const manager = new VehiclesManager();
  t.mock.getter(ClientRockMod, "instance", () => ({ net: { events: { emitInternal() {} } } }));
  return { client: manager.getByRemoteID(7), server, serverRaw, raw, write, meta, listeners };
}

test("server extra colours survive client paint, and cleared channels restore independently", (t) => {
  const { client, server, write } = setup(t, { "rockMod:pearlescentColor": 42 });
  server.setWheelColor(44);
  client.setModColor1(3, 1, 0);
  assert.deepEqual(client.getExtraColours(), { pearlescentColor: 42, wheelColor: 44 });
  server.setPearlescentColor(0);
  write("rockMod:wheelColor", null);
  assert.deepEqual(client.getExtraColours(), { pearlescentColor: 0, wheelColor: 156 });
  write("rockMod:pearlescentColor", null);
  assert.deepEqual(client.getExtraColours(), { pearlescentColor: 5, wheelColor: 156 });
  client.setModColor1(4, 1, 9);
  assert.deepEqual(client.getExtraColours(), { pearlescentColor: 9, wheelColor: 156 });
});

test("a paint update before the queued pearl event preserves the colour to restore", (t) => {
  const { client, meta, write } = setup(t);
  const key = "rockMod:pearlescentColor";
  meta.set(key, 42);
  client.setModColor1(3, 1, 5);
  write(key, 42);
  assert.equal(client.getExtraColours().pearlescentColor, 42);
  write(key, null);
  assert.equal(client.getExtraColours().pearlescentColor, 5);
});

test("previously serialized RGBA and current server colours reach a streamed vehicle", (t) => {
  const { server, raw, meta } = setup(t, { "rockMod:customPrimaryColor": { _r: 7, _g: 8, _b: 9, _a: 40 } });
  assert.deepEqual(raw.primary, { r: 7, g: 8, b: 9 });
  const restored = server.customPrimaryColor;
  assert.deepEqual([restored.r, restored.g, restored.b, restored.a], [7, 8, 9, 40]);
  server.setCustomPrimaryColor({ r: 32, g: 48, b: 0, a: 128 });
  assert.deepEqual(meta.get("rockMod:customPrimaryColor"), { r: 32, g: 48, b: 0, a: 128 });
  assert.deepEqual(raw.primary, { r: 32, g: 48, b: 0 });
  server.setPrimaryColor(5);
  assert.equal(raw.primary, undefined);
});

test("clearing a neon override restores the current vehicle's original colour while neon stays on", (t) => {
  const { server, raw, write } = setup(t);
  server.setNeonEnabled(true);
  server.setNeonColor(3, 5, 0);
  assert.deepEqual(raw.neon, { r: 3, g: 5, b: 0 });
  write("rockMod:neonColor", null);
  assert.deepEqual(raw.neon, { r: 12, g: 34, b: 56 });
  assert.equal(raw.sides.size, 4);
  raw.setNeonLightsColour({ r: 0, g: 1, b: 2 });
  server.setNeonColor(1, 2, 3);
  write("rockMod:neonColor", undefined);
  assert.deepEqual(raw.neon, { r: 0, g: 1, b: 2 });
});

test("stream-in applies pending tuning and a replacement handle receives every active key", (t) => {
  const { server, raw, listeners } = setup(t, {}, 0);
  server.setWheelType(2);
  server.setMod(23, 3);
  server.setMod(18, 0);
  server.setWindowTint(1);
  assert.equal(raw.windowTint, -1);
  raw.handle = 10;
  listeners.emit("vehicleStreamIn", raw);
  assert.deepEqual([raw.wheelType, raw.mods.get(23), raw.mods.get(18), raw.windowTint], [2, 3, true, 1]);
  raw.handle = 11;
  raw.mods.clear();
  raw.windowTint = -1;
  raw.wheelType = 0;
  server.setNeonEnabled(true);
  assert.deepEqual([raw.wheelType, raw.mods.get(23), raw.mods.get(18), raw.windowTint], [2, 3, true, 1]);
  server.setWheelType(4);
  assert.equal(raw.mods.get(23), 3);
});

test("a failed first override does not retain an old baseline for the next override", (t) => {
  const { server, raw, write } = setup(t);
  const warn = t.mock.method(console, "warn", () => {});
  const fail = () => {
    throw Error("unavailable vehicle");
  };
  t.mock.method(raw, "setWindowTint").mock.mockImplementationOnce(fail);
  t.mock.method(raw, "setNeonLightsColour").mock.mockImplementationOnce(fail);
  server.setWindowTint(1);
  server.setNeonColor(3, 5, 0);
  assert.equal(warn.mock.callCount(), 2);
  write("rockMod:windowTint", null);
  write("rockMod:neonColor", null);
  raw.setWindowTint(4);
  raw.setNeonLightsColour({ r: 4, g: 5, b: 6 });
  server.setWindowTint(2);
  server.setNeonColor(0, 0, 0);
  write("rockMod:windowTint", null);
  write("rockMod:neonColor", null);
  assert.equal(raw.windowTint, 4);
  assert.deepEqual(raw.neon, { r: 4, g: 5, b: 6 });
});

test("platform tuning bypasses legacy colour metadata while model extras still sync", (t) => {
  const { client, server, serverRaw, meta, write } = setup(t, {}, 10, true);
  server.setPearlescentColor(42);
  assert.equal(serverRaw.pearlescentColor, 42);
  assert.equal(meta.has("rockMod:pearlescentColor"), false);
  write("rockMod:pearlescentColor", 3);
  client.setModColor1(3, 1, 9);
  assert.equal(client.getExtraColours().pearlescentColor, 9);

  const setExtra = t.mock.fn();
  vimp.natives.vehicle.setVehicleExtra = setExtra;
  write("rockMod:extras", { 2: true });
  assert.deepEqual(
    setExtra.mock.calls.map((call) => call.arguments),
    [[10, 2, false]],
  );
});
