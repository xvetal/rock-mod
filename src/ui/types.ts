/** Handler of an event delivered to the page; handlers with typed parameters are accepted as-is. */
export type UiEventHandler = (...args: never[]) => unknown;

/** Raw page events, without the channels, envelopes or RPC of IUiBridge. */
export interface IUiTransport<Listener extends UiEventHandler = (...args: unknown[]) => void> {
  on(eventName: string, listener: Listener): void;
  off(eventName: string, listener: Listener): void;
  emitClient(eventName: string, ...args: unknown[]): void;
}

/** Handler of an RPC addressed to the page; may return a value or a promise of it. */
export type UiRpcHandler = (...args: never[]) => unknown;

export type UiRpcTarget = "server" | "client";

/** Outgoing RPC from the page, passed to the rejection hooks. */
export interface IUiRpcCall {
  readonly target: UiRpcTarget;
  readonly method: string;
  readonly id: number;
}

export interface IUiBridgeOptions {
  /** Outgoing RPC timeout in ms (default 10 000). */
  rpcTimeoutMs?: number;
  /** Rejection value for a refused RPC; default is `UiRpcError` built from the refusal payload. */
  rpcError?: (payload: unknown, call: IUiRpcCall) => unknown;
  /** Rejection value for a timed out RPC; default is `UiRpcTimeoutError`. */
  rpcTimeout?: (call: IUiRpcCall) => unknown;
}

/** Page side of the bridge between a CEF page and the game client. */
export interface IUiBridge {
  onClient(eventName: string, handler: UiEventHandler): void;
  offClient(eventName: string, handler: UiEventHandler): void;
  onServer(eventName: string, handler: UiEventHandler): void;
  offServer(eventName: string, handler: UiEventHandler): void;
  onClientRPC(method: string, handler: UiRpcHandler): void;
  onServerRPC(method: string, handler: UiRpcHandler): void;
  emitClientEvent(eventName: string, ...args: unknown[]): void;
  emitServerEvent(eventName: string, ...args: unknown[]): void;
  callClientRPC(method: string, ...args: unknown[]): Promise<unknown>;
  callServerRPC(method: string, ...args: unknown[]): Promise<unknown>;
  /** Native hotkeys while the game owns input; returns an unsubscribe function. */
  onHotkeyReleased(handler: (key: string) => void): () => void;
  mockServerEvent(eventName: string, ...args: unknown[]): void;
}
