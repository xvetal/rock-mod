type Vector = { x: number; y: number; z: number };
type Wrapper = (...args: unknown[]) => unknown;
/** `invoke` is the plain call with floats marshalled, for a missing wrapper. */
type Override = (args: unknown[], invoke: (args: unknown[]) => unknown) => unknown;

/** Named `mp.game.<ns>.<method>` wrapper; undefined when this RageMP build lacks it. */
function wrapper(ns: string, method: string): [object, Wrapper] | undefined {
  const nsObj = (mp.game as unknown as Record<string, Record<string, unknown> | undefined>)[ns];
  const fn = nsObj?.[method];
  return nsObj && typeof fn === "function" ? [nsObj, fn as Wrapper] : undefined;
}

function toVector(raw: unknown): Vector | undefined {
  if (raw === null || typeof raw !== "object") return undefined;
  const [x, y, z] = Array.isArray(raw) ? (raw as unknown[]) : [(raw as Vector).x, (raw as Vector).y, (raw as Vector).z];
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) return undefined;
  if (z !== undefined && (typeof z !== "number" || !Number.isFinite(z))) return undefined;
  return { x, y, z: typeof z === "number" ? z : 0 };
}

function firstFilled(...candidates: (Vector | undefined)[]): Vector | undefined {
  return candidates.find((c) => c && (c.x !== 0 || c.y !== 0 || c.z !== 0));
}

/** Road node in the VIMP tuple shape `[found, [x, y, z], heading]` from any wrapper answer form. */
function readRoadNode(raw: unknown): [boolean, number[], number] | null {
  if (raw === null || typeof raw !== "object") return null;
  if (Array.isArray(raw)) {
    if (raw[0] === false) return null;
    const point = toVector(raw[1]);
    return point ? [true, [point.x, point.y, point.z], Number(raw[2]) || 0] : null;
  }
  const shape = raw as Record<string, unknown>;
  const point = firstFilled(
    toVector(shape["outPosition"]),
    toVector(shape["position"]),
    toVector(shape["coords"]),
    toVector(shape),
  );
  if (!point) return null;
  const heading = Number(shape["outHeading"] ?? shape["heading"] ?? 0) || 0;
  return [true, [point.x, point.y, point.z], heading];
}

/** Vector answer of the first wrapper that exists, as the VIMP tuple `[x, y, z]`; zeros when none answers. */
function vectorTuple(args: unknown[], ...candidates: ([object, Wrapper] | undefined)[]): [number, number, number] {
  for (const found of candidates) {
    if (!found) continue;
    const point = toVector(found[1].apply(found[0], args));
    if (point) return [point.x, point.y, point.z];
  }
  return [0, 0, 0];
}

/** The `mp.cameras.gameplay` method as a wrapper; undefined when this RageMP build lacks it. */
function gameplayCamera(method: string): [object, Wrapper] | undefined {
  const camera = (mp as unknown as { cameras?: { gameplay?: Record<string, unknown> } }).cameras?.gameplay;
  const fn = camera?.[method];
  return camera && typeof fn === "function" ? [camera, fn as Wrapper] : undefined;
}

/** Calls the wrapper, or the plain invoke when the wrapper is missing. */
function viaWrapper(ns: string, method: string): Override {
  return (args, invoke) => {
    const found = wrapper(ns, method);
    return found ? found[1].apply(found[0], args) : invoke(args);
  };
}

/**
 * Natives that `mp.game.invoke` cannot marshal: pointer outputs, vector returns,
 * string returns and float-only signatures. They go through the named wrappers
 * and answer in the same tuple shape as the VIMP caller.
 */
export const RAGE_NATIVE_OVERRIDES: Readonly<Record<string, Override>> = {
  // GET_ENTITY_COORDS: invoke returns no vector.
  "0x3fef770d40960d5a": (args) => {
    const found = wrapper("entity", "getCoords");
    const point = found ? toVector(found[1].apply(found[0], args)) : undefined;
    return point ? [point.x, point.y, point.z] : [0, 0, 0];
  },
  // GET_GAMEPLAY_CAM_COORD: invoke returns no vector.
  "0x14d6f5678d8f1b37": (args) => vectorTuple(args, wrapper("cam", "getGameplayCamCoord"), gameplayCamera("getCoord")),
  // GET_GAMEPLAY_CAM_ROT: invoke returns no vector.
  "0x837765a25378f0bb": (args) => vectorTuple(args, wrapper("cam", "getGameplayCamRot"), gameplayCamera("getRot")),
  // GET_SCREEN_RESOLUTION: two output pointers.
  "0x888d57e407e63624": () => {
    const found = wrapper("graphics", "getScreenResolution");
    const size = found ? toVector(found[1].call(found[0])) : undefined;
    return size ? [size.x, size.y] : [0, 0];
  },
  // GET_CLOSEST_VEHICLE_NODE_WITH_HEADING: two output pointers.
  "0xff071fb798b803b0": (args) => {
    const notFound = [false, [0, 0, 0], 0];
    const found = wrapper("pathfind", "getClosestVehicleNodeWithHeading");
    if (!found) return notFound;
    // The wrapper may reject a fractional height weight; retry with a whole one.
    for (const zMeasureMult of [args[4], Math.round(Number(args[4]))]) {
      try {
        return (
          readRoadNode(found[1].call(found[0], args[0], args[1], args[2], args[3], zMeasureMult, args[5])) ?? notFound
        );
      } catch {
        /* next argument form */
      }
    }
    return notFound;
  },
  // GET_POSITION_BY_SIDE_OF_ROAD: output pointer; current RageMP names the wrapper getPointOnRoadSide.
  "0x16f46fb18c8009e4": (args) => {
    const found = wrapper("pathfind", "getPointOnRoadSide") ?? wrapper("pathfind", "getPositionBySideOfRoad");
    const node = found ? readRoadNode(found[1].call(found[0], args[0], args[1], args[2], args[3])) : null;
    return node ? [true, node[1]] : [false, [0, 0, 0]];
  },
  // GET_MODEL_DIMENSIONS: two output pointers; answers `[min, max]` like VIMP.
  "0x03e8d3d5f549087a": (args) => {
    const found = wrapper("misc", "getModelDimensions") ?? wrapper("gameplay", "getModelDimensions");
    const raw = found ? (found[1].call(found[0], args[0]) as { minimum?: unknown; maximum?: unknown } | null) : null;
    const min = toVector(raw?.minimum);
    const max = toVector(raw?.maximum);
    return min && max
      ? [
          [min.x, min.y, min.z],
          [max.x, max.y, max.z],
        ]
      : [
          [0, 0, 0],
          [0, 0, 0],
        ];
  },
  // GET_STREET_NAME_AT_COORD: two output pointers.
  "0x2eb41072b4c1e4c0": (args) => {
    const found = wrapper("pathfind", "getStreetNameAtCoord");
    if (!found) return [0, 0];
    const raw = found[1].call(found[0], args[0], args[1], args[2]);
    if (Array.isArray(raw)) return [Number(raw[0]) || 0, Number(raw[1]) || 0];
    const shape = raw as { streetName?: number; crossingRoad?: number } | undefined;
    return [Number(shape?.streetName) || 0, Number(shape?.crossingRoad) || 0];
  },
  // GET_STREET_NAME_FROM_HASH_KEY: string return.
  "0xd0ef8a959b8a4cb9": (args) => {
    const found = wrapper("ui", "getStreetNameFromHashKey");
    const raw = found ? found[1].call(found[0], args[0]) : "";
    return typeof raw === "string" ? raw : "";
  },
  // GET_WATER_HEIGHT: output pointer; the wrapper answers the height.
  "0xf6829842c06ae524": (args) => {
    const found = wrapper("water", "getWaterHeight");
    const height = found ? Number(found[1].call(found[0], args[0], args[1], args[2])) || 0 : 0;
    return [height !== 0, height];
  },
  // DELETE_ROPE, DETACH_ROPE_FROM_ENTITY: in/out rope pointer.
  "0x52b4829281364649": viaWrapper("rope", "deleteRope"),
  "0xbcf3026912a8647d": viaWrapper("rope", "detachRopeFromEntity"),
  "0x8d8686b622b88120": viaWrapper("audio", "playSoundFromCoord"),
  // Float-only signatures: CREATE/REMOVE_MODEL_SWAP, camera depth of field and shake, screen blur.
  "0x92c47782fda8b2a3": viaWrapper("entity", "createModelSwap"),
  "0x033c0f9a64e229ae": viaWrapper("entity", "removeModelSwap"),
  "0x16a96863a17552bb": viaWrapper("cam", "setUseShallowDofMode"),
  "0x3fa4bf0a7ab7de2c": viaWrapper("cam", "setNearDof"),
  "0xedd91296cd01aee0": viaWrapper("cam", "setFarDof"),
  "0x5ee29b4d7d5df897": viaWrapper("cam", "setDofStrength"),
  "0xa13b0222f3d94a94": viaWrapper("cam", "setUseHiDof"),
  "0xfd55e49555e017cf": viaWrapper("cam", "shakeGameplayCam"),
  "0x0ef93e9f3d08c178": viaWrapper("cam", "stopGameplayCamShaking"),
  "0xa328a24aaa6b7fdc": viaWrapper("graphics", "transitionToBlurred"),
  "0xefacc8aef94430d5": viaWrapper("graphics", "transitionFromBlurred"),
  "0xde81239437e8c5a8": viaWrapper("graphics", "disableScreenblurFade"),
};
