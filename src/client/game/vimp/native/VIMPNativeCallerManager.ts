/// <reference types="@vimp-mp/types/client" />

import { type INativeCallerManager } from "../../common/native/INativeCallerManager";

type NativeBinding = (...args: unknown[]) => unknown;

/**
 * Natives by hash on VIMP: `vimp.natives.getByHash` gives the typed binding, so argument
 * and return types are VIMP's own. The result is reshaped to the RAGE convention.
 */
export class VIMPNativeCallerManager implements INativeCallerManager {
  private readonly _resolved = new Map<string, NativeBinding>();

  public callNative(hash: string, ...args: unknown[]): unknown {
    return VIMPNativeCallerManager._adaptResult(this._invoke(hash, args));
  }

  public callNativeFloat(hash: string, ...args: unknown[]): number {
    const result = this._invoke(hash, args);
    // VIMP names the scalar return when the native also has output parameters.
    const value = result !== null && typeof result === "object" && "return" in result ? result.return : result;
    return typeof value === "number" ? value : Number(value) || 0;
  }

  private _invoke(hash: string, args: unknown[]): unknown {
    const key = hash.toLowerCase();
    let binding = this._resolved.get(key);
    if (!binding) {
      binding = this._resolve(hash);
      this._resolved.set(key, binding);
    }
    try {
      return binding(...args);
    } catch (error) {
      // VIMP names the bad argument but not the native; add it so the failing call can be found.
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`VIMP native ${binding.name || hash} (${hash}): ${reason}`);
    }
  }

  private _resolve(hash: string): NativeBinding {
    const binding = vimp.natives.getByHash(hash) as NativeBinding | undefined;
    if (!binding) {
      throw new Error(`VIMPNativeCallerManager.callNative: VIMP client has no native ${hash}`);
    }
    return binding;
  }

  /**
   * VIMP returns booleans and objects where RAGE gives 0/1 and tuples: a top-level boolean
   * becomes 0/1, an object becomes `Object.values` with nested objects flattened one level.
   * Booleans inside a tuple stay booleans.
   */
  private static _adaptResult(r: unknown): unknown {
    if (typeof r === "boolean") {
      return r ? 1 : 0;
    }
    if (r === null || typeof r !== "object" || Array.isArray(r)) {
      return r;
    }
    return Object.values(r as Record<string, unknown>).map((v) => {
      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
        return Object.values(v as Record<string, unknown>);
      }
      return v;
    });
  }
}
