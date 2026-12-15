/** Server features of newer VIMP runtimes, by capability flag. */
export type VIMPFeatureFlag =
  | "supportsEntityVisibility"
  | "supportsEntityPhysics"
  | "supportsPlayerClipsets"
  | "supportsPlayerAttach"
  | "supportsVehicleTrailer";

const warned = new Set<VIMPFeatureFlag>();

/** Whether the server has the feature; without it the call is dropped and the first drop is logged. */
export function vimpFeature(flag: VIMPFeatureFlag, call: string): boolean {
  if (vimp[flag] === true) return true;
  if (!warned.has(flag)) {
    warned.add(flag);
    console.warn(`[rock-mod] VIMP: no vimp.${flag} on this server; ${call} and the like do nothing`);
  }
  return false;
}
