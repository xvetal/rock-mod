import { type INativeCallerManager } from "@RockMod/client/game";
import { NATIVE_FLOAT_PARAMS } from "./_generated/floatParams";
import { RAGE_NATIVE_OVERRIDES } from "./RageNativeOverrides";

/** Smallest nudge that makes RageMP pass a whole number as a float. */
const FLOAT_EPSILON = 0.0001;

export class RageNativeCallerManager implements INativeCallerManager {
  public callNative(hash: string, ...args: unknown[]): unknown {
    const key = hash.toLowerCase();
    const override = RAGE_NATIVE_OVERRIDES[key];
    const invoke = (callArgs: unknown[]): unknown =>
      mp.game.invoke(hash, ...RageNativeCallerManager._floatArgs(key, callArgs));
    return override ? override(args, invoke) : invoke(args);
  }

  public callNativeFloat(hash: string, ...args: unknown[]): number {
    return mp.game.invokeFloat(hash, ...RageNativeCallerManager._floatArgs(hash.toLowerCase(), args));
  }

  /**
   * `mp.game.invoke` sends whole numbers as ints, so float parameters get a tiny fraction.
   * Zero has the same bits as an int and stays exact: a nudged zero vector would gain a direction.
   */
  private static _floatArgs(key: string, args: unknown[]): unknown[] {
    const floatIndexes = NATIVE_FLOAT_PARAMS[key];
    if (!floatIndexes) return args;
    let result = args;
    for (const index of floatIndexes) {
      const value = args[index];
      if (typeof value !== "number" || value === 0 || !Number.isInteger(value)) continue;
      if (result === args) result = [...args];
      result[index] = value + FLOAT_EPSILON;
    }
    return result;
  }
}
