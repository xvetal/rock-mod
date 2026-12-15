const assert = require("node:assert/strict");
const { test } = require("node:test");
const { VIMPBlip } = require("../dist/server/entities/vimp/blip/VIMPBlip");
const { VIMPMarker } = require("../dist/server/entities/vimp/marker/VIMPMarker");
const { MockBlip } = require("../dist/server/entities/mock/blip/MockBlip");
const { MockMarker } = require("../dist/server/entities/mock/marker/MockMarker");

function updateMap(blip, marker) {
  blip.setScale(1.5);
  blip.setShortRange(true);
  blip.setRotation(90);
  blip.setDrawDistance(250);
  marker.setType(3);
  assert.equal(blip.scale, 1.5);
  assert.equal(blip.shortRange, true);
  assert.equal(blip.rotation, 90);
  assert.equal(blip.drawDistance, 250);
  assert.equal(marker.markerType, 3);
}

test("VIMP writes server blip settings and marker type to the existing objects", () => {
  const vimpBlip = {};
  const vimpMarker = {};
  updateMap(new VIMPBlip({ vimpBlip }), new VIMPMarker({ vimpMarker }));
  assert.deepEqual(vimpBlip, { scale: 1.5, shortRange: true, rotation: 90, drawDistance: 250 });
  assert.equal(vimpMarker.type, 3);
});

test("mock blips and markers reflect server updates", () => {
  const position = { x: 0, y: 0, z: 0 };
  updateMap(new MockBlip({ id: 1, position }), new MockMarker({ id: 2, position }));
});

test("RAGE writes blip settings and marker type to the existing objects", () => {
  const { RageBlip } = require("../dist/server/entities/ragemp/blip/RageBlip");
  const { RageMarker } = require("../dist/server/entities/ragemp/marker/RageMarker");
  const blip = {};
  const marker = {};
  updateMap(new RageBlip({ mpEntity: blip }), new RageMarker({ mpEntity: marker }));
  assert.deepEqual(blip, { scale: 1.5, shortRange: true, rotation: 90, drawDistance: 250 });
  assert.equal(marker.model, 3);
});
