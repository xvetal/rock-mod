/** Events that carry rock-mod RPC on VIMP; both sides use the same names on their own bus. */
export const VIMP_RPC_EVENT = {
  call: "rm::rpc:call",
  result: "rm::rpc:result",
} as const;

/** A call without an answer is rejected after this time. */
export const VIMP_RPC_TIMEOUT_MS = 30_000;

export function rpcErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
