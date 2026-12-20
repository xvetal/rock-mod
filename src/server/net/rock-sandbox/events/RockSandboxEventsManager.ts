import { type RockSandboxPlayer } from "@rock-sandbox/types/server";
import { type IEventsManager } from "../../common/events/IEventsManager";
import { type IClientToServerEvents, type IServerToClientEvents } from "../../../../shared";
import { type IServerInternalEvents } from "../../common/events/types";
import { type IPlayer } from "../../../entities";
import { getRockSandbox } from "../../../internal/getRockSandbox";
import { wrapPlayer } from "../../../entities/rock-sandbox/player/RockSandboxPlayer";
import { offPlayerEvent, onPlayerEvent } from "./playerEvents";

type ClientListener = (player: IPlayer, ...args: unknown[]) => void;
type NativeClientListener = (player: RockSandboxPlayer, ...args: unknown[]) => void;
const clientWrappers = new WeakMap<ClientListener, NativeClientListener>();

export class RockSandboxEventsManager implements IEventsManager {
  public onInternal(events: Partial<IServerInternalEvents>): void {
    const api = getRockSandbox();
    for (const [eventName, handler] of Object.entries(events)) {
      // Local emitInternal calls already have SDK arguments and keep synchronous throw semantics.
      api.on<string, never[]>(eventName, handler);
      onPlayerEvent(api, eventName, handler);
    }
  }

  public offInternal<K extends keyof IServerInternalEvents>(eventName: K, listener: IServerInternalEvents[K]): void {
    const api = getRockSandbox();
    api.off<string, never[]>(eventName, listener);
    offPlayerEvent(api, eventName, listener);
  }

  public emitInternal<K extends keyof IServerInternalEvents>(
    eventName: K,
    ...args: Parameters<IServerInternalEvents[K]>
  ): void {
    getRockSandbox().emit<string>(eventName, ...args);
  }

  public onClient(events: Partial<IClientToServerEvents>): void {
    const api = getRockSandbox();
    for (const [eventName, listener] of Object.entries(events)) {
      const handler = listener as ClientListener;
      let wrapper = clientWrappers.get(handler);
      if (!wrapper) {
        wrapper = (player, ...args): void => handler(wrapPlayer(player), ...args);
        clientWrappers.set(handler, wrapper);
      }
      api.onClient<string, unknown[]>(eventName, wrapper);
    }
  }

  public offClient<K extends keyof IClientToServerEvents>(eventName: K, listener: IClientToServerEvents[K]): void {
    const wrapper = clientWrappers.get(listener as ClientListener);
    if (wrapper) getRockSandbox().offClient<string, unknown[]>(eventName, wrapper);
  }

  public emitClient<K extends keyof IServerToClientEvents>(
    player: IPlayer,
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): void {
    player.emitEvent(eventName, ...args);
  }

  public emitAllClients<K extends keyof IServerToClientEvents>(
    eventName: K,
    ...args: Parameters<IServerToClientEvents[K]>
  ): void {
    getRockSandbox().emitAllClients<string>(eventName, ...args);
  }
}
