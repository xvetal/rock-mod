const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");
const commonjs = require("@rollup/plugin-commonjs");
const { VIMPVehicle: ServerVehicle } = require("../dist/server/entities/vimp/vehicle/VIMPVehicle");

let VehiclesManager;
before(async () => {
  const bundle = await rollup({
    input: require.resolve("../dist/client/entities/vimp/vehicle/VIMPVehiclesManager"),
    plugins: [nodeResolve(), commonjs()],
  });
  try {
    const { output } = await bundle.generate({ format: "es", inlineDynamicImports: true });
    ({ VIMPVehiclesManager: VehiclesManager } = await import(
      "data:text/javascript;base64," + Buffer.from(output[0].code).toString("base64")
    ));
  } finally {
    await bundle.close();
  }
});

function setup(t, initialMeta = {}) {
  const meta = new Map(Object.entries(initialMeta));
  const listeners = new Map();
  const colours = { pearlescentcolor: 5, wheelcolor: 156 };
  let kit = 65535;
  const raw = {
    id: 2,
    remoteId: 7,
    isRemote: true,
    isExists: true,
    handle: 10,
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
    on(name, callback) {
      listeners.set(name, callback);
    },
    vehicles: { all: [raw] },
    entities: { ENTITY_TYPE: { Vehicle: 2 }, getStreamSyncedMeta: (_type, _id, key) => meta.get(key) },
    natives: {
      entity: { doesEntityExist: (handle) => handle === raw.handle && handle > 0 },
      vehicle: {
        getVehicleModKit: () => kit,
        setVehicleModKit: (_handle, value) => {
          kit = value;
        },
        getVehicleExtraColours: () => ({ ...colours }),
      },
    },
  };
  t.after(() => {
    if (previous === undefined) delete global.vimp;
    else global.vimp = previous;
  });
  function write(key, value) {
    meta.set(key, value);
    listeners.get("streamSyncedMetaChange")({ entityType: 2, entityId: 7, key, newValue: value });
  }
  const server = new ServerVehicle({
    vimpVehicle: {
      getStreamSyncedMeta: (key) => meta.get(key),
      setStreamSyncedMeta: (key, value) => write(key, JSON.parse(JSON.stringify(value))),
    },
    onDestroy() {},
  });
  const manager = new VehiclesManager();
  return { client: manager.getByRemoteID(7), server, raw, write, meta };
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
