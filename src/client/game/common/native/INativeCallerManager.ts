export interface INativeCallerManager {
  callNative(hash: string, ...args: unknown[]): unknown;
  /** Calls a native that returns a float and gives back its value as a number. */
  callNativeFloat(hash: string, ...args: unknown[]): number;
}
