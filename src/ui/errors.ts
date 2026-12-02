import { type IUiRpcCall } from "./types";

/** Refusal of an RPC; `code` and `params` carry a translation key and its values when the sender gave them. */
export class UiRpcError extends Error {
  public readonly code: string | undefined;

  public readonly params: Readonly<Record<string, unknown>> | undefined;

  public constructor(message: string, code?: string, params?: Readonly<Record<string, unknown>>) {
    super(message);
    this.name = "UiRpcError";
    this.code = code;
    this.params = params;
  }
}

export class UiRpcTimeoutError extends Error {
  public readonly call: IUiRpcCall;

  public constructor(call: IUiRpcCall, timeoutMs: number) {
    super(`RPC ${call.method} (${call.target}) timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
    this.call = call;
  }
}

/** Turns a refusal payload (`{ message, code?, params? }`, a string or an Error) into an Error. */
export function toUiRpcError(payload: unknown): Error {
  if (payload instanceof Error) return payload;
  if (typeof payload === "string") return new UiRpcError(payload);
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    const { message, code, params } = payload as { message: unknown; code?: unknown; params?: unknown };
    const isParams = typeof params === "object" && params !== null && !Array.isArray(params);
    return new UiRpcError(
      String(message),
      typeof code === "string" ? code : undefined,
      isParams ? (params as Record<string, unknown>) : undefined,
    );
  }
  return new UiRpcError("Unknown RPC error");
}
