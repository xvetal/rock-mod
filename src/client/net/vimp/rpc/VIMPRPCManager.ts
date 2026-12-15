import { type IRPCManager } from "../../common/rpc/IRPCManager";
import { type IClientRPCList, type IServerRPCList } from "@shared/net/common/rpc/types";
import { VIMP_RPC_EVENT, VIMP_RPC_TIMEOUT_MS, rpcErrorMessage } from "@shared/internal/vimpRpcProtocol";

type ClientHandler = (...args: unknown[]) => unknown;

interface IPendingCall {
  rpcName: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** RAGE procs over VIMP events: a call carries an id, the other side answers with the result or the error text. */
export class VIMPRPCManager implements IRPCManager {
  private readonly _handlers = new Map<string, ClientHandler>();

  private readonly _pending = new Map<number, IPendingCall>();

  private _nextCallId = 1;

  public constructor() {
    vimp.on(VIMP_RPC_EVENT.call, (callId: unknown, rpcName: unknown, args: unknown) => {
      void this._handleCall(callId, rpcName, args);
    });
    vimp.on(VIMP_RPC_EVENT.result, (callId: unknown, ok: unknown, value: unknown) => {
      this._settle(Number(callId), ok === true, value);
    });
    // Answers of the old session never arrive.
    vimp.on("connectionStateChanged", (state: { connected?: boolean } | null) => {
      if (state?.connected) return;
      for (const [callId, call] of this._pending) {
        this._settle(callId, false, `RPC ${call.rpcName}: connection to the server lost`);
      }
    });
  }

  public register<K extends keyof IClientRPCList>(
    rpcName: K,
    handler: (...args: Parameters<IClientRPCList[K]>) => ReturnType<IClientRPCList[K]>,
  ): void {
    if (this._handlers.has(rpcName))
      console.warn(`[rock-mod] RPC "${rpcName}" is registered again; the new handler replaces the old one`);
    this._handlers.set(rpcName, handler as unknown as ClientHandler);
  }

  public unregister<K extends keyof IClientRPCList>(rpcName: K): void {
    this._handlers.delete(rpcName);
  }

  public getHandler(name: string): ClientHandler | undefined {
    return this._handlers.get(name);
  }

  public emitServer<K extends keyof IServerRPCList>(
    rpcName: K,
    ...args: Parameters<IServerRPCList[K]>
  ): Promise<ReturnType<IServerRPCList[K]>> {
    const callId = this._nextCallId++;
    return new Promise<ReturnType<IServerRPCList[K]>>((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(callId);
        reject(new Error(`RPC ${rpcName} to the server timed out after ${VIMP_RPC_TIMEOUT_MS} ms`));
      }, VIMP_RPC_TIMEOUT_MS);
      this._pending.set(callId, { rpcName, resolve: resolve as (value: unknown) => void, reject, timer });
      try {
        vimp.emitServer(VIMP_RPC_EVENT.call, callId, rpcName, args);
      } catch (error) {
        this._pending.delete(callId);
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  private async _handleCall(callId: unknown, rpcName: unknown, args: unknown): Promise<void> {
    let ok = true;
    let value: unknown;
    try {
      const handler = this._handlers.get(String(rpcName));
      if (!handler) throw new Error(`RPC "${String(rpcName)}" is not registered on the client`);
      value = await handler(...(Array.isArray(args) ? args : []));
    } catch (error) {
      ok = false;
      value = rpcErrorMessage(error);
    }
    vimp.emitServer(VIMP_RPC_EVENT.result, callId, ok, value ?? null);
  }

  private _settle(callId: number, ok: boolean, value: unknown): void {
    const call = this._pending.get(callId);
    if (!call) return;
    this._pending.delete(callId);
    clearTimeout(call.timer);
    if (ok) call.resolve(value ?? undefined);
    else call.reject(new Error(String(value)));
  }
}
