import { type IRPCManager } from "../../common/rpc/IRPCManager";
import { type VIMPPlayer } from "../../../entities/vimp/player/VIMPPlayer";
import { type IClientRPCList, type IServerRPCList } from "../../../../shared/net/common/rpc/types";
import { VIMP_RPC_EVENT, VIMP_RPC_TIMEOUT_MS, rpcErrorMessage } from "../../../../shared/internal/vimpRpcProtocol";
import { ServerInternalEventName } from "../../common/events/types";
import { type VIMPEventsManager } from "../events/VIMPEventsManager";
import { RockMod } from "../../../RockMod";

type ServerHandler = (player: VIMPPlayer, ...args: unknown[]) => unknown;

interface IPendingCall {
  playerId: number;
  rpcName: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface IVIMPSender {
  readonly id: number;
  emit(eventName: string, ...args: unknown[]): boolean | void;
}

/** RAGE procs over VIMP events: a call carries an id, the other side answers with the result or the error text. */
export class VIMPRPCManager implements IRPCManager {
  private readonly _handlers = new Map<string, ServerHandler>();

  private readonly _pending = new Map<number, IPendingCall>();

  private _nextCallId = 1;

  public constructor(events: VIMPEventsManager) {
    vimp.on(VIMP_RPC_EVENT.call, (sender: IVIMPSender, callId: unknown, rpcName: unknown, args: unknown) => {
      void this._handleCall(sender, callId, rpcName, args);
    });
    vimp.on(VIMP_RPC_EVENT.result, (sender: IVIMPSender, callId: unknown, ok: unknown, value: unknown) => {
      this._settle(sender.id, Number(callId), ok === true, value);
    });
    events.onInternal({
      [ServerInternalEventName.PlayerQuit]: (player) => this._rejectPlayer(player.id),
    });
  }

  public register<K extends keyof IServerRPCList>(
    rpcName: K,
    handler: (player: VIMPPlayer, ...args: Parameters<IServerRPCList[K]>) => ReturnType<IServerRPCList[K]>,
  ): void {
    if (this._handlers.has(rpcName))
      console.warn(`[rock-mod] RPC "${rpcName}" is registered again; the new handler replaces the old one`);
    this._handlers.set(rpcName, handler as unknown as ServerHandler);
  }

  public unregister<K extends keyof IServerRPCList>(rpcName: K): void {
    this._handlers.delete(rpcName);
  }

  public emitClient<K extends keyof IClientRPCList>(
    player: VIMPPlayer,
    rpcName: K,
    ...args: Parameters<IClientRPCList[K]>
  ): Promise<ReturnType<IClientRPCList[K]>> {
    const vimpPlayer = vimp.players.getById(player.id) as IVIMPSender | null;
    if (!vimpPlayer || !player.isExists) {
      return Promise.reject(new Error(`Player with id ${player.id} not found`));
    }

    const callId = this._nextCallId++;
    return new Promise<ReturnType<IClientRPCList[K]>>((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(callId);
        reject(new Error(`RPC ${rpcName} to player ${player.id} timed out after ${VIMP_RPC_TIMEOUT_MS} ms`));
      }, VIMP_RPC_TIMEOUT_MS);
      this._pending.set(callId, {
        playerId: player.id,
        rpcName,
        resolve: resolve as (value: unknown) => void,
        reject,
        timer,
      });
      try {
        if (vimpPlayer.emit(VIMP_RPC_EVENT.call, callId, rpcName, args) === false) {
          this._settle(player.id, callId, false, `RPC ${rpcName} was not delivered to player ${player.id}`);
        }
      } catch (error) {
        this._pending.delete(callId);
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  private async _handleCall(sender: IVIMPSender, callId: unknown, rpcName: unknown, args: unknown): Promise<void> {
    const player = RockMod.instance.players.findByID(sender.id) as VIMPPlayer | null;
    if (!player) return;
    let ok = true;
    let value: unknown;
    try {
      const handler = this._handlers.get(String(rpcName));
      if (!handler) throw new Error(`RPC "${String(rpcName)}" is not registered on the server`);
      value = await handler(player, ...(Array.isArray(args) ? args : []));
    } catch (error) {
      ok = false;
      value = rpcErrorMessage(error);
    }
    // The sender may have left while the handler ran, and the id may belong to a new connection.
    if (RockMod.instance.players.findByID(sender.id) !== player || !player.isExists) return;
    const vimpPlayer = vimp.players.getById(sender.id) as IVIMPSender | null;
    vimpPlayer?.emit(VIMP_RPC_EVENT.result, callId, ok, value ?? null);
  }

  private _settle(playerId: number, callId: number, ok: boolean, value: unknown): void {
    const call = this._pending.get(callId);
    if (!call || call.playerId !== playerId) return;
    this._pending.delete(callId);
    clearTimeout(call.timer);
    if (ok) call.resolve(value ?? undefined);
    else call.reject(new Error(String(value)));
  }

  private _rejectPlayer(playerId: number): void {
    for (const [callId, call] of this._pending) {
      if (call.playerId !== playerId) continue;
      this._settle(playerId, callId, false, `RPC ${call.rpcName}: player ${playerId} left`);
    }
  }
}
