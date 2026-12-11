import { type IServerToClientEvents, type IClientToServerEvents } from "@shared/net/common/events/types";
import { type IClientInternalEvents } from "./types";

export interface IEventsManager {
  onRaw(events: Partial<IClientEvents>): void;
  offRaw<K extends keyof IClientEvents>(eventName: K, listener?: IClientEvents[K]): void;

  onInternal(events: Partial<IClientInternalEvents>): void;
  offInternal<K extends keyof IClientInternalEvents>(eventName: K, listener?: IClientInternalEvents[K]): void;
  emitInternal<K extends keyof IClientInternalEvents>(
    eventName: K,
    ...args: Parameters<IClientInternalEvents[K]>
  ): void;

  onServer(events: Partial<IServerToClientEvents>): void;
  offServer<K extends keyof IServerToClientEvents>(eventName: K, listener?: IServerToClientEvents[K]): void;
  /**
   * Arguments travel as plain data: entity wrappers are not resolved on the server, pass `remoteId` instead.
   * Throws when the platform refuses to send the event (e.g. arguments over its size limit).
   */
  emitServer<K extends keyof IClientToServerEvents>(eventName: K, ...args: Parameters<IClientToServerEvents[K]>): void;

  register(event: string, listener: (...args: unknown[]) => void): void;
  unregister(event: string): void;
}
