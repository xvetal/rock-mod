import { type IVehiclePartDamage } from "../common/vehicle-part-damage";

/** Game tyre indices a tyre or wheel target accepts. */
export const VEHICLE_TYRE_INDICES: readonly number[] = [0, 1, 2, 3, 4, 5, 45, 47];
/** Windows 0-7. */
export const VEHICLE_WINDOW_COUNT = 8;

export function isVehicleTyreIndex(tyre: number): boolean {
  return Number.isInteger(tyre) && VEHICLE_TYRE_INDICES.includes(tyre);
}

export function isVehicleWindowIndex(window: number): boolean {
  return Number.isInteger(window) && window >= 0 && window < VEHICLE_WINDOW_COUNT;
}

export function emptyVehiclePartDamage(): IVehiclePartDamage {
  return Object.freeze({
    brokenDoors: Object.freeze([]),
    tyres: Object.freeze({}),
    removedWheels: Object.freeze([]),
    removedWindows: Object.freeze([]),
    removedBumpers: Object.freeze({ front: false, rear: false }),
    envEffScale: null,
  });
}

function indices(value: unknown, valid: (index: number) => boolean): number[] {
  if (!Array.isArray(value)) return [];
  const list = value.filter((index): index is number => typeof index === "number" && valid(index));
  return [...new Set(list)].sort((a, b) => a - b);
}

/** Part damage from an entity variable or a platform object; anything malformed reads as intact. */
export function readVehiclePartDamage(value: unknown): IVehiclePartDamage {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return emptyVehiclePartDamage();
  const raw = value as Partial<Record<keyof IVehiclePartDamage, unknown>>;
  const tyres: Record<number, "flat" | "rim"> = {};
  if (raw.tyres !== null && typeof raw.tyres === "object") {
    for (const [key, state] of Object.entries(raw.tyres as Record<string, unknown>)) {
      const tyre = Number(key);
      if (isVehicleTyreIndex(tyre) && (state === "flat" || state === "rim")) tyres[tyre] = state;
    }
  }
  const bumpers = (raw.removedBumpers ?? {}) as { front?: unknown; rear?: unknown };
  const scale = typeof raw.envEffScale === "number" && Number.isFinite(raw.envEffScale) ? raw.envEffScale : null;
  return Object.freeze({
    brokenDoors: Object.freeze(indices(raw.brokenDoors, (door) => Number.isInteger(door) && door >= 0 && door < 8)),
    tyres: Object.freeze(tyres),
    removedWheels: Object.freeze(indices(raw.removedWheels, isVehicleTyreIndex)),
    removedWindows: Object.freeze(indices(raw.removedWindows, isVehicleWindowIndex)),
    removedBumpers: Object.freeze({ front: bumpers.front === true, rear: bumpers.rear === true }),
    envEffScale: scale === null ? null : Math.min(1, Math.max(0, scale)),
  });
}

export function isVehiclePartDamageEmpty(damage: IVehiclePartDamage): boolean {
  return (
    damage.brokenDoors.length === 0 &&
    Object.keys(damage.tyres).length === 0 &&
    damage.removedWheels.length === 0 &&
    damage.removedWindows.length === 0 &&
    !damage.removedBumpers.front &&
    !damage.removedBumpers.rear &&
    damage.envEffScale === null
  );
}

type PartDamagePatch =
  | { kind: "door"; index: number }
  | { kind: "tyre"; index: number; state: "flat" | "rim" }
  | { kind: "wheel"; index: number }
  | { kind: "window"; index: number }
  | { kind: "bumper"; front: boolean }
  | { kind: "envEff"; scale: number | null };

/** The damage after a change; it only grows (a rim stays a rim), except paint wear. */
export function withVehiclePartDamage(value: unknown, patch: PartDamagePatch): IVehiclePartDamage {
  const damage = readVehiclePartDamage(value);
  const add = (list: readonly number[], index: number): number[] =>
    [...new Set([...list, index])].sort((a, b) => a - b);
  switch (patch.kind) {
    case "door":
      return readVehiclePartDamage({ ...damage, brokenDoors: add(damage.brokenDoors, patch.index) });
    case "wheel":
      return readVehiclePartDamage({ ...damage, removedWheels: add(damage.removedWheels, patch.index) });
    case "window":
      return readVehiclePartDamage({ ...damage, removedWindows: add(damage.removedWindows, patch.index) });
    case "bumper":
      return readVehiclePartDamage({
        ...damage,
        removedBumpers: patch.front
          ? { ...damage.removedBumpers, front: true }
          : { ...damage.removedBumpers, rear: true },
      });
    case "tyre": {
      const state = damage.tyres[patch.index] === "rim" ? "rim" : patch.state;
      return readVehiclePartDamage({ ...damage, tyres: { ...damage.tyres, [patch.index]: state } });
    }
    case "envEff":
      return readVehiclePartDamage({ ...damage, envEffScale: patch.scale });
  }
}

/**
 * Wheel slot of a game tyre index: 4 wheels 0, 1, 4, 5 -> 0-3; 2 wheels 0, 4 -> 0, 1; otherwise the
 * tyre index itself when the vehicle has such a wheel. `null` when the vehicle has no such wheel.
 */
export function wheelOfTyre(tyre: number, wheelCount: number): number | null {
  let slot: number | null;
  if (wheelCount === 4) slot = ({ 0: 0, 1: 1, 4: 2, 5: 3 } as Record<number, number>)[tyre] ?? null;
  else if (wheelCount === 2) slot = ({ 0: 0, 4: 1 } as Record<number, number>)[tyre] ?? null;
  else slot = tyre;
  return slot !== null && slot >= 0 && slot < wheelCount ? slot : null;
}
