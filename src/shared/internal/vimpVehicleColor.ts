import { RGBA } from "../common/utils/color";

/** Older servers serialized the backing fields of RGBA into stream-synced meta. */
export function readVimpVehicleColor(value: unknown): RGBA | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const r = Number(source["r"] ?? source["_r"]);
  const g = Number(source["g"] ?? source["_g"]);
  const b = Number(source["b"] ?? source["_b"]);
  if (![r, g, b].every(Number.isFinite)) return null;
  const a = Number(source["a"] ?? source["_a"]);
  return new RGBA(r, g, b, Number.isFinite(a) ? a : undefined);
}
