/// <reference types="@vimp-mp/types/client" />

import { type INativeCallerManager } from "../../common/native/INativeCallerManager";

type NativeBinding = (...args: unknown[]) => unknown;

/** Hash literal in the source of a generated `vimp.natives` binding. */
const HASH_IN_SOURCE = /__vimp_invokeNative\(\s*(0x[0-9a-f]+)n/i;

/**
 * Natives by hash on VIMP: `vimp.natives.getByHash` gives the typed binding, so argument
 * and return types are VIMP's own. The result is reshaped to the RAGE convention.
 */
export class VIMPNativeCallerManager implements INativeCallerManager {
  private readonly _resolved = new Map<string, NativeBinding>();

  /** Bindings by hash read from their source; only for clients without `getByHash`. */
  private _legacyIndex: Map<bigint, NativeBinding> | null = null;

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
    return binding(...args);
  }

  private _resolve(hash: string): NativeBinding {
    const natives = vimp.natives;
    const binding =
      typeof natives.getByHash === "function"
        ? (natives.getByHash(hash) as NativeBinding | undefined)
        : this._legacyBinding(hash);
    if (!binding) {
      throw new Error(`VIMPNativeCallerManager.callNative: VIMP client has no native ${hash}`);
    }
    return binding;
  }

  /**
   * TODO(remove): clients older than `vimp.natives.getByHash` (VIMP preview, 04.12.2026).
   * Delete with `_legacyIndex` once stands run that client.
   */
  private _legacyBinding(hash: string): NativeBinding | undefined {
    if (!this._legacyIndex) {
      this._legacyIndex = new Map();
      for (const namespace of Object.values(vimp.natives as unknown as Record<string, unknown>)) {
        if (!namespace || typeof namespace !== "object") continue;
        for (const binding of Object.values(namespace as Record<string, unknown>)) {
          if (typeof binding !== "function") continue;
          const match = HASH_IN_SOURCE.exec(Function.prototype.toString.call(binding));
          if (match?.[1]) this._legacyIndex.set(BigInt(match[1]), binding as NativeBinding);
        }
      }
    }
    return this._legacyIndex.get(BigInt.asUintN(64, BigInt(hash)));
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
