import { type IEventsManager } from "../../common/events/IEventsManager";
import { type ClientEmitResult, type IServerInternalEvents } from "../../common/events/types";
import { type IClientToServerEvents, type IServerToClientEvents } from "../../../../shared";
import { type RagePlayer } from "../../../entities/ragemp/player/RagePlayer";
import { RockMod } from "../../../RockMod";

type ClientListener = (player: RagePlayer, ...args: unknown[]) => void;

interface IRageServerInternalEvents extends IServerInternalEvents, IServerEvents {}

export class RageEventsManager implements IEventsManager {
  private readonly _clientHandlers = new Map<string, Map<unknown, (player: PlayerMp, ...args: unknown[]) => void>>();

  public onInternal(events: Partial<IRageServerInternalEvents>): void {
    mp.events.add(events);
  }

  public offInternal<K extends keyof IRageServerInternalEvents>(eventName: K): void {
    mp.events.remove(eventName);
  }

  public emitInternal<K extends keyof IRageServerInternalEvents>(
    eventName: K,
    ...args: Parameters<IRageServerInternalEvents[K]>
  ): void {
    mp.events.call(eventName, ...args);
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
      const callback = RageEventsManager._wrapClientListener(eventName, listener as ClientListener);
      handlers.set(listener, callback);
      mp.events.add(eventName, callback);
    }
  }

  public offClient<K extends keyof IClientToServerEvents>(eventName: K, listener: IClientToServerEvents[K]): void {
    const handlers = this._clientHandlers.get(eventName);
    const callback = handlers?.get(listener);
    if (!handlers || !callback) return;
    handlers.delete(listener);
    if (!handlers.size) this._clientHandlers.delete(eventName);
    mp.events.remove(eventName, callback);
  }

  public emitClient<K extends keyof IServerToClientEvents>(
    player: RagePlayer,
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): ClientEmitResult {
    const mpPlayer = mp.players.at(player.id);

    if (!mpPlayer) {
      throw new Error(`Player with id ${player.id} not found`);
    }

    // RAGE reports nothing about delivery: a call that did not throw counts as accepted.
    mpPlayer.call(eventName, args);
    return { ok: true };
  }

  public emitAllClients<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): void {
    mp.players.forEach((mpPlayer) => {
      mpPlayer.call(eventName, args);
    });
  }

  // Only the sender changes: RAGE passes its native player, handlers expect the Rock-Mod one.
  private static _wrapClientListener(
    eventName: string,
    handler: ClientListener,
  ): (mpPlayer: PlayerMp, ...args: unknown[]) => void {
    return (mpPlayer, ...args) => {
      const player =
        mpPlayer && mp.players.exists(mpPlayer)
          ? (RockMod.instance.players.findByID(mpPlayer.id) as RagePlayer | null)
          : null;
      if (!player) {
        console.warn(`[rock-mod] client event "${eventName}" dropped: sender is not a connected player`);
        return;
      }
      handler(player, ...args);
    };
  }
}
