import { toUiRpcError, UiRpcTimeoutError } from "./errors";
import { parseArg, serializeArgs } from "./json";
import {
  type IUiBridge,
  type IUiBridgeOptions,
  type IUiRpcCall,
  type UiEventHandler,
  type UiRpcHandler,
  type UiRpcTarget,
} from "./types";

const DEFAULT_RPC_TIMEOUT_MS = 10_000;

/** Channels and events of the game client side of the bridge; must match `client/game/common/browser/uiPageProtocol.ts`. */
export const UiBridgeChannel = {
  ClientEvent: "api:client:event:emit",
  ServerEvent: "api:server:event:emit",
  ClientRpcCall: "api:client:rpc:call",
  ServerRpcCall: "api:server:rpc:call",
  RpcRequest: "rpc:request",
  RpcResponse: "rpc:response",
} as const;

/** Globals the game client calls through browser `execute`. */
interface IUiBridgeGlobals {
  __receive_client_event?: (eventName: string, ...args: unknown[]) => void;
  __receive_server_event?: (eventName: string, ...args: unknown[]) => void;
  __proceed_rpc?: (requestId: number | string, result: unknown, error: unknown) => void;
}

interface IUiRpcRequest {
  from?: string;
  requestId: string | number;
  method: string;
  params?: unknown;
}

interface IPendingRpc {
  call: IUiRpcCall;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  timeoutId: ReturnType<typeof setTimeout>;
}

type AnyHandler = (...args: unknown[]) => unknown;

/** Platform-neutral page protocol; subclasses only deliver outgoing messages to their platform. */
export abstract class UiBridge implements IUiBridge {
  private _closed = false;

  private _rpcIdAi = 0;

  private readonly _pendingRpcs = new Map<number, IPendingRpc>();

  /** Calls dropped by timeout: their late answer is expected and ignored. */
  private readonly _expiredRpcs = new Set<number>();

  private readonly _clientEventHandlers = new Map<string, Set<UiEventHandler>>();

  private readonly _serverEventHandlers = new Map<string, Set<UiEventHandler>>();

  private readonly _clientRpcHandlers = new Map<string, UiRpcHandler>();

  private readonly _serverRpcHandlers = new Map<string, UiRpcHandler>();

  private readonly _options: IUiBridgeOptions;

  public constructor(options: IUiBridgeOptions = {}) {
    this._options = options;
    const page = globalThis as IUiBridgeGlobals;
    page.__receive_client_event = (eventName, ...args): void => this.deliver("client", eventName, args);
    page.__receive_server_event = (eventName, ...args): void => this.deliver("server", eventName, args);
    page.__proceed_rpc = (requestId, result, error): void => this.settleRpc(requestId, result, error);
    this.onClient(UiBridgeChannel.RpcRequest, (request: IUiRpcRequest) => {
      this._answerRpc(request).catch((error: unknown) => console.error("[rock-mod/ui] RPC answer failed", error));
    });
  }

  public abstract emitClientEvent(eventName: string, ...args: unknown[]): void;

  public abstract emitServerEvent(eventName: string, ...args: unknown[]): void;

  public onClient(eventName: string, handler: UiEventHandler): void {
    UiBridge._subscribe(this._clientEventHandlers, eventName, handler);
  }

  public offClient(eventName: string, handler: UiEventHandler): void {
    UiBridge._unsubscribe(this._clientEventHandlers, eventName, handler);
  }

  public onServer(eventName: string, handler: UiEventHandler): void {
    UiBridge._subscribe(this._serverEventHandlers, eventName, handler);
  }

  public offServer(eventName: string, handler: UiEventHandler): void {
    UiBridge._unsubscribe(this._serverEventHandlers, eventName, handler);
  }

  public onClientRPC(method: string, handler: UiRpcHandler): void {
    UiBridge._register(this._clientRpcHandlers, method, handler);
  }

  public onServerRPC(method: string, handler: UiRpcHandler): void {
    UiBridge._register(this._serverRpcHandlers, method, handler);
  }

  public callClientRPC(method: string, ...args: unknown[]): Promise<unknown> {
    return this._callRpc("client", method, args);
  }

  public callServerRPC(method: string, ...args: unknown[]): Promise<unknown> {
    return this._callRpc("server", method, args);
  }

  public onHotkeyReleased(_handler: (key: string) => void): () => void {
    return (): void => {};
  }

  public mockServerEvent(eventName: string, ..._args: unknown[]): void {
    throw new Error(`Cannot mock server event ${eventName} on a live platform`);
  }

  /** Runs page handlers of an incoming event. */
  protected deliver(source: "client" | "server", eventName: string, args: readonly unknown[]): void {
    const handlers = (source === "client" ? this._clientEventHandlers : this._serverEventHandlers).get(eventName);
    if (!handlers) return;
    for (const handler of [...handlers]) (handler as AnyHandler)(...args);
  }

  /** Settles an outgoing RPC; ids may arrive as strings, late answers after a timeout are ignored. */
  protected settleRpc(requestId: number | string, result: unknown, error: unknown): void {
    const id = Number(requestId);
    const pending = this._pendingRpcs.get(id);
    if (!pending) {
      if (!this._expiredRpcs.delete(id)) console.warn(`[rock-mod/ui] Answer for unknown RPC ${String(requestId)}`);
      return;
    }
    clearTimeout(pending.timeoutId);
    this._pendingRpcs.delete(id);
    if (error) {
      pending.reject(this._options.rpcError ? this._options.rpcError(error, pending.call) : toUiRpcError(error));
    } else {
      pending.resolve(result);
    }
  }

  /** Closes the bridge: pending calls are rejected with `reason`, new calls are refused. */
  protected close(reason: Error): void {
    this._closed = true;
    for (const pending of this._pendingRpcs.values()) {
      clearTimeout(pending.timeoutId);
      pending.reject(reason);
    }
    this._pendingRpcs.clear();
    this._expiredRpcs.clear();
  }

  private _callRpc(target: UiRpcTarget, method: string, args: readonly unknown[]): Promise<unknown> {
    if (this._closed) return Promise.reject(new Error("UI bridge is closed"));
    const call: IUiRpcCall = { target, method, id: this._rpcIdAi++ };
    const timeoutMs = this._options.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS;

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        const pending = this._pendingRpcs.get(call.id);
        if (!pending) return;
        this._pendingRpcs.delete(call.id);
        this._expiredRpcs.add(call.id);
        pending.reject(
          this._options.rpcTimeout ? this._options.rpcTimeout(call) : new UiRpcTimeoutError(call, timeoutMs),
        );
      }, timeoutMs);
      this._pendingRpcs.set(call.id, { call, resolve, reject, timeoutId });

      try {
        const channel = target === "server" ? UiBridgeChannel.ServerRpcCall : UiBridgeChannel.ClientRpcCall;
        this.emitClientEvent(channel, call.id, method, ...serializeArgs(args));
      } catch (error) {
        clearTimeout(timeoutId);
        this._pendingRpcs.delete(call.id);
        reject(error);
      }
    });
  }

  /** Answers an RPC from the game; async handlers are awaited so the caller gets the value, not `{}`. */
  private async _answerRpc(request: IUiRpcRequest): Promise<void> {
    if (this._closed) return;
    let handlers: Map<string, UiRpcHandler> | undefined;
    if (request.from === "server") handlers = this._serverRpcHandlers;
    else if (request.from === "client") handlers = this._clientRpcHandlers;
    const handler = handlers?.get(request.method);

    if (!handler) {
      this.emitClientEvent(UiBridgeChannel.RpcResponse, request.requestId, {
        error: { message: `Method ${request.method} not found` },
      });
      return;
    }

    let args: unknown[] = [];
    if (request.params !== undefined && request.params !== null) {
      args = Array.isArray(request.params) ? request.params : [request.params];
    }

    try {
      const result: unknown = await (handler as AnyHandler)(...args.map(parseArg));
      if (this._closed) return;
      this.emitClientEvent(UiBridgeChannel.RpcResponse, request.requestId, { result });
    } catch (error) {
      if (this._closed) return;
      const message = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
      this.emitClientEvent(UiBridgeChannel.RpcResponse, request.requestId, { error: { message } });
    }
  }

  private static _subscribe(map: Map<string, Set<UiEventHandler>>, eventName: string, handler: UiEventHandler): void {
    let handlers = map.get(eventName);
    if (!handlers) {
      handlers = new Set();
      map.set(eventName, handlers);
    }
    handlers.add(handler);
  }

  private static _unsubscribe(map: Map<string, Set<UiEventHandler>>, eventName: string, handler: UiEventHandler): void {
    const handlers = map.get(eventName);
    if (!handlers) return;
    handlers.delete(handler);
    if (handlers.size === 0) map.delete(eventName);
  }

  private static _register(map: Map<string, UiRpcHandler>, method: string, handler: UiRpcHandler): void {
    if (map.has(method)) throw new Error(`RPC with method ${method} already exists`);
    map.set(method, handler);
  }
}
