import { type IEventsManager } from "../../common/events/IEventsManager";
import { type ClientEmitResult, type IServerInternalEvents } from "../../common/events/types";
import Player = AltVServer.Player;
import { type IClientToServerEvents, type IServerToClientEvents } from "../../../../shared";
import { type AltVPlayer } from "../../../entities/altv/player/AltVPlayer";
import { RockMod } from "../../../RockMod";

type ClientListener = (player: AltVPlayer, ...args: unknown[]) => void;
type NativeClientListener = (player: Player, ...args: unknown[]) => void;

interface IAltVServerInternalEvents extends IServerInternalEvents, AltVServer.IServerEvent {}

export class AltVEventsManager implements IEventsManager {
  private readonly _clientHandlers = new Map<string, Map<unknown, NativeClientListener>>();

  public onInternal(events: Partial<IAltVServerInternalEvents>): void {
    for (const eventName of Object.keys(events)) {
      // @ts-expect-error Add types
      AltVServer.on(eventName, events[eventName]);
    }
  }

  public offInternal<K extends keyof IServerInternalEvents>(eventName: K, listener: IServerInternalEvents[K]): void {
    AltVServer.off(eventName, listener);
  }

  public emitInternal<K extends keyof IServerInternalEvents>(
    eventName: K,
    ...args: Parameters<IServerInternalEvents[K]>
  ): void {
    AltVServer.emit(eventName, ...args);
  }

  public onClient(events: Partial<IClientToServerEvents>): void {
    for (const [eventName, listener] of Object.entries(events)) {
      if (!listener) continue;
      let handlers = this._clientHandlers.get(eventName);
      if (!handlers) {
        handlers = new Map();
        this._clientHandlers.set(eventName, handlers);
      }
      if (handlers.has(listener)) continue;
      const callback = AltVEventsManager._wrapClientListener(eventName, listener as ClientListener);
      handlers.set(listener, callback);
      AltVServer.onClient(eventName, callback);
    }
  }

  public offClient<K extends keyof IClientToServerEvents>(eventName: K, listener: IClientToServerEvents[K]): void {
    const handlers = this._clientHandlers.get(eventName);
    const callback = handlers?.get(listener);
    if (!handlers || !callback) return;
    handlers.delete(listener);
    if (!handlers.size) this._clientHandlers.delete(eventName);
    AltVServer.offClient(eventName, callback);
  }

  public emitClient<K extends keyof IServerToClientEvents>(
    player: AltVPlayer,
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult {
    const mpPlayer = Player.getByID(player.id);

    if (!mpPlayer) {
      throw new Error(`Player with id ${player.id} not found`);
    }

    mpPlayer.emit(eventName, ...args);
    return { ok: true };
  }

  public emitAllClients<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): void {
    Player.all.forEach((player) => player.emit(eventName, ...args));
  }

  // Only the sender changes: alt:V passes its native player, handlers expect the Rock-Mod one.
  private static _wrapClientListener(eventName: string, handler: ClientListener): NativeClientListener {
    return (nativePlayer, ...args) => {
      const player = nativePlayer?.valid
        ? (RockMod.instance.players.findByID(nativePlayer.id) as AltVPlayer | null)
        : null;
      if (!player) {
        console.warn(`[rock-mod] client event "${eventName}" dropped: sender is not a connected player`);
        return;
      }
      handler(player, ...args);
    };
  }
}
