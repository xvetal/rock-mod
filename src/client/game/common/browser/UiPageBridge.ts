import { type IEventsManager } from "@RockMod/client/net/common/events/IEventsManager";
import { type IClientInternalEvents } from "@RockMod/client/net/common/events/types";
import { UI_PAGE_CHANNEL, UI_PAGE_GLOBAL } from "./uiPageProtocol";

/** Who the page addresses: handlers of the game client or the server. */
export type UiPageTarget = "client" | "server";

/** Game RPC addressed to the page; `from` picks its `onClientRPC` or `onServerRPC` handler. */
export interface IUiPageRpcRequest {
  readonly from: string;
  readonly requestId: string;
  readonly method: string;
  /** Serialized parameters, passed to the page as is. */
  readonly params?: string | undefined;
}

export type UiPageEventHandler = (target: UiPageTarget, eventName: string, args: unknown[]) => void;
export type UiPageRpcCallHandler = (
  target: UiPageTarget,
  requestId: string,
  method: string,
  ...params: unknown[]
) => void;
export type UiPageRpcResponseHandler = (requestId: string, response: unknown) => void;

/** Game client side of the bridge with the main CEF page (the page side is `rock-mod/ui`). */
export interface IUiPageBridge {
  /** Delivers an event to the page handlers subscribed with `onClient` or `onServer` (`source`). */
  emit(source: UiPageTarget, eventName: string, args: readonly unknown[]): void;
  /** Calls an RPC handler of the page; the answer comes to `onRpcResponse`. */
  requestRpc(request: IUiPageRpcRequest): void;
  /** Settles an RPC the page called (`onRpcCall`). */
  settleRpc(requestId: string, result: unknown, error: unknown): void;
  /** Events the page emits, RPC traffic excluded. Returns an unsubscribe function. */
  onEvent(handler: UiPageEventHandler): () => void;
  /** Receives each page RPC argument in order after the method name. Returns an unsubscribe function. */
  onRpcCall(handler: UiPageRpcCallHandler): () => void;
  /** Page answers to `requestRpc`. Returns an unsubscribe function. */
  onRpcResponse(handler: UiPageRpcResponseHandler): () => void;
}

interface IBrowserExecutor {
  execute(code: string): void;
}

/** JS literal of an argument; `undefined` and non-finite numbers keep their value instead of turning into `null`. */
function pageLiteral(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value) ?? "undefined";
}

function pageCall(fn: string, args: readonly unknown[]): string {
  return `${fn}(${args.map(pageLiteral).join(",")})`;
}

/** Platform-neutral: needs only `execute` on the main browser and page events on the client event bus. */
export class UiPageBridge implements IUiPageBridge {
  private readonly _eventHandlers = new Set<UiPageEventHandler>();

  private readonly _rpcCallHandlers = new Set<UiPageRpcCallHandler>();

  private readonly _rpcResponseHandlers = new Set<UiPageRpcResponseHandler>();

  private _listening = false;

  public constructor(
    private readonly _browser: IBrowserExecutor,
    private readonly _events: IEventsManager,
  ) {}

  public emit(source: UiPageTarget, eventName: string, args: readonly unknown[]): void {
    const fn = source === "server" ? UI_PAGE_GLOBAL.ServerEvent : UI_PAGE_GLOBAL.ClientEvent;
    this._browser.execute(pageCall(fn, [eventName, ...args]));
  }

  public requestRpc(request: IUiPageRpcRequest): void {
    this.emit("client", UI_PAGE_CHANNEL.RpcRequest, [request]);
  }

  public settleRpc(requestId: string, result: unknown, error: unknown): void {
    this._browser.execute(pageCall(UI_PAGE_GLOBAL.RpcAnswer, [String(requestId), result, error]));
  }

  public onEvent(handler: UiPageEventHandler): () => void {
    return this._add(this._eventHandlers, handler);
  }

  public onRpcCall(handler: UiPageRpcCallHandler): () => void {
    return this._add(this._rpcCallHandlers, handler);
  }

  public onRpcResponse(handler: UiPageRpcResponseHandler): () => void {
    return this._add(this._rpcResponseHandlers, handler);
  }

  private _add<T>(handlers: Set<T>, handler: T): () => void {
    this._listen();
    handlers.add(handler);
    return (): void => {
      handlers.delete(handler);
    };
  }

  /** Subscribes to the page channels on first use, so a client that never talks to a page stays untouched. */
  private _listen(): void {
    if (this._listening) return;
    this._listening = true;
    const events = {
      [UI_PAGE_CHANNEL.ClientEvent]: (payload: unknown): void => this._receive("client", payload),
      [UI_PAGE_CHANNEL.ServerEvent]: (payload: unknown): void => this._receive("server", payload),
    };
    this._events.onInternal(events as unknown as Partial<IClientInternalEvents>);
  }

  private _receive(target: UiPageTarget, payload: unknown): void {
    const envelope = UiPageBridge._parseEnvelope(payload);
    if (!envelope) {
      console.warn(`[rock-mod] Malformed page event envelope on the ${target} channel`);
      return;
    }
    const { eventName, args } = envelope;

    if (target === "client") {
      if (eventName === UI_PAGE_CHANNEL.RpcResponse) {
        for (const handler of [...this._rpcResponseHandlers]) handler(String(args[0]), args[1]);
        return;
      }
      if (eventName === UI_PAGE_CHANNEL.ClientRpcCall || eventName === UI_PAGE_CHANNEL.ServerRpcCall) {
        const rpcTarget: UiPageTarget = eventName === UI_PAGE_CHANNEL.ServerRpcCall ? "server" : "client";
        const [requestId, method, ...params] = args;
        for (const handler of [...this._rpcCallHandlers])
          handler(rpcTarget, String(requestId), String(method), ...params);
        return;
      }
    }

    for (const handler of [...this._eventHandlers]) handler(target, eventName, args);
  }

  private static _parseEnvelope(payload: unknown): { eventName: string; args: unknown[] } | null {
    let value: unknown = payload;
    if (typeof payload === "string") {
      try {
        value = JSON.parse(payload);
      } catch {
        return null;
      }
    }
    if (!value || typeof value !== "object") return null;
    const { eventName, args } = value as { eventName?: unknown; args?: unknown };
    if (typeof eventName !== "string") return null;
    return { eventName, args: Array.isArray(args) ? args : [] };
  }
}
