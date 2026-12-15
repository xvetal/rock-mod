const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const loadClientModule = require("../test-support/load-client-module.cjs");

const style = { color: { r: 12, g: 34, b: 56 }, width: 2, blurRadius: 0, blurIntensity: 0, throughWalls: false };
let RageGraphicsManager;
let VIMPGraphicsManager;

before(async () => {
  ({ RageGraphicsManager } = await loadClientModule(
    require.resolve("../dist/client/game/ragemp/graphics/RageGraphicsManager"),
  ));
  ({ VIMPGraphicsManager } = await loadClientModule(
    require.resolve("../dist/client/game/vimp/graphics/VIMPGraphicsManager"),
  ));
});

function usePlatform(t, name, platform) {
  const previous = globalThis[name];
  globalThis[name] = platform;
  t.after(() => {
    if (previous === undefined) delete globalThis[name];
    else globalThis[name] = previous;
  });
}

function useRageGraphics(t, game) {
  // The graphics manager also registers a periodic world effects update.
  t.mock.method(globalThis, "setInterval", () => {});
  usePlatform(t, "mp", { game, events: { add() {}, callRemote() {} } });
  return new RageGraphicsManager();
}

test("RAGE box outlines stop and resume with the overlay pass", (t) => {
  const drawLine = t.mock.fn();
  const graphics = useRageGraphics(t, {
    graphics: {
      createEntityOverlayBatch: () => ({ destroy() {} }),
      setEntityOverlayPassEnabled() {},
      drawLine,
    },
    entity: {
      isVisible: () => true,
      getAlpha: () => 255,
      getOffsetFromInWorldCoords: (_, x, y, z) => ({ x, y, z }),
    },
    misc: { getModelDimensions: () => ({ minimum: { x: -1, y: -1, z: -1 }, maximum: { x: 1, y: 1, z: 1 } }) },
  });
  const box = graphics.createEntityOverlayBatch({ ...style, shape: "box" });
  const entity = { mpEntity: { handle: 17, model: 123 } };
  graphics.setEntityOverlayPassEnabled(true);
  box.addThisFrame(entity);
  assert.equal(drawLine.mock.callCount(), 12);
  graphics.setEntityOverlayPassEnabled(false);
  box.addThisFrame(entity);
  assert.equal(drawLine.mock.callCount(), 12);
  graphics.setEntityOverlayPassEnabled(true);
  box.addThisFrame(entity);
  assert.equal(drawLine.mock.callCount(), 24);
  box.destroy();
});

test("a destroyed RAGE batch ignores late style changes and repeated disposal", (t) => {
  const calls = [];
  const graphics = useRageGraphics(t, {
    graphics: {
      createEntityOverlayBatch: () => ({
        destroy: () => calls.push("destroy"),
        update: () => calls.push("update"),
      }),
    },
  });
  const batch = graphics.createEntityOverlayBatch(style);
  batch.destroy();
  batch.setStyle({ ...style, width: 4 });
  batch.destroy();
  assert.deepEqual(calls, ["destroy"]);
});

// The module registers a single render callback shared by all VIMP batches.
let render;
function vimpOverlay(t) {
  const submissions = [];
  let activeBatches = 0;
  usePlatform(t, "vimp", {
    on(event, handler) {
      if (event === "render") render = handler;
    },
    natives: {
      entity: { doesEntityExist: () => true, isEntityVisible: () => true, getEntityAlpha: () => 255 },
    },
    entityOverlay: {
      available: true,
      createBatch() {
        activeBatches++;
        return {
          submit(handles) {
            submissions.push([...handles]);
            return [];
          },
          destroy() {
            activeBatches--;
            return true;
          },
        };
      },
    },
  });
  const graphics = new VIMPGraphicsManager();
  graphics.setEntityOverlayPassEnabled(true);
  const batch = graphics.createEntityOverlayBatch(style);
  t.after(() => batch.destroy());
  return { graphics, batch, submissions, active: () => activeBatches };
}

test("VIMP drops queued handles when the overlay pass is disabled before render", (t) => {
  const { graphics, batch, submissions } = vimpOverlay(t);
  batch.addThisFrame({ handle: 17 });
  graphics.setEntityOverlayPassEnabled(false);
  render();
  graphics.setEntityOverlayPassEnabled(true);
  batch.addThisFrame({ handle: 23 });
  render();
  assert.deepEqual(submissions, [[23]]);
});

test("restyling a destroyed VIMP overlay leaves its native batch released", (t) => {
  const { batch, active } = vimpOverlay(t);
  assert.equal(active(), 1);
  batch.destroy();
  batch.setStyle({ ...style, width: 4 });
  assert.equal(active(), 0);
});
