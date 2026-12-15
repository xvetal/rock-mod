/** Normalises a platform slot limit: a positive integer, otherwise `null`. */
export function toSlotLimit(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}
