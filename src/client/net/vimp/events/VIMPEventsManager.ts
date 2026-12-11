/// <reference types="@vimp-mp/types/client" />
import { type IEventsManager } from "../../common/events/IEventsManager";
import { ClientInternalEventName, type IClientInternalEvents } from "../../common/events/types";
import { type IPlayer } from "@RockMod/client/entities";
import { type IClientToServerEvents, type IServerToClientEvents } from "@shared/net/common/events/types";

type Listener = (...args: unknown[]) => void;

/**
 * RAGE built-in event names that VIMP either never fires or fires with other arguments, mapped to the
 * rock-mod event that carries the same meaning (null: none). `render` has the same contract and is absent.
 */
const RAGE_RAW_EVENT_REPLACEMENTS: ReadonlyMap<string, string | null> = new Map<string, string | null>([
  ["browserCreated", null],
  ["browserDomReady", null],
  ["browserLoadingFailed", null],
  ["playerEnterCheckpoint", null],
  ["playerExitCheckpoint", null],
  ["consoleCommand", null],
  ["click", ClientInternalEventName.Click],
  ["playerChat", null],
  ["playerCommand", null],
  ["playerDeath", ClientInternalEventName.PlayerDeath],
  ["playerJoin", ClientInternalEventName.PlayerConnected],
  ["playerQuit", ClientInternalEventName.PlayerDisconnected],
  ["playerReady", ClientInternalEventName.PlayerReady],
  ["playerResurrect", null],
  ["playerRuleTriggered", null],
  ["playerSpawn", ClientInternalEventName.PlayerSpawn],
  ["playerWeaponShot", ClientInternalEventName.PlayerWeaponShot],
  ["dummyEntityCreated", null],
  ["dummyEntityDestroyed", null],
  ["entityControllerChange", null],
  ["replayEditorRequest", null],
  ["incomingDamage", ClientInternalEventName.IncomingDamage],
  ["outgoingDamage", ClientInternalEventName.OutgoingDamage],
  ["meleeActionDamage", null],
  ["playerEnterVehicle", ClientInternalEventName.PlayerEnterVehicle],
  ["playerLeaveVehicle", ClientInternalEventName.PlayerLeaveVehicle],
  ["playerStartTalking", null],
  ["playerStopTalking", null],
  ["entityStreamIn", ClientInternalEventName.EntityStreamIn],
  ["entityStreamOut", ClientInternalEventName.EntityStreamOut],
  ["playerCreateWaypoint", null],
  ["playerReachWaypoint", null],
  ["playerEnterColshape", null],
  ["playerExitColshape", null],
  ["explosion", null],
  ["projectile", null],
  ["uncaughtException", null],
  ["unhandledRejection", null],
]);

/**
 * `IEventsManager` over the VIMP client API.
 *
 * VIMP delivers built-in, server and CEF events through one `vimp.on` registry
 * with `off` and a local `emit`, and network events carry every argument. So
 * each method maps directly onto `vimp.on`/`off`/`emit`/`emitServer`.
 * Each handler is isolated as on RAGE: an exception is logged and the other handlers still run.
 */
export class VIMPEventsManager implements IEventsManager {
  private readonly _sticky = new Map<string, unknown[]>();

  private readonly _warnedRawEvents = new Set<string>();

  private readonly _warnedEntityArgEvents = new Set<string>();

  /** Isolated wrappers by event and original listener; `off` pops the latest one, as `vimp.off` does. */
  private readonly _wrapped = new Map<string, Map<Listener, Listener[]>>();

  // VIMP dispatches the handlers. Track SDK spawn subscriptions to decide when to replay.
  private readonly _playerSpawnListeners: Listener[] = [];

  /** Called when an event gains its first or loses its last listener. */
  private readonly _listenerWatchers = new Map<string, (listening: boolean) => void>();

  private readonly _listening = new Map<string, boolean>();

  public onRaw(events: Partial<IClientEvents>): void {
    for (const event of Object.keys(events)) this._warnRageRawEvent(event);
    this._onAll(events);
  }

  public offRaw<K extends keyof IClientEvents>(eventName: K, listener?: IClientEvents[K]): void {
    this._off(eventName as string, listener as Listener | undefined);
  }

  public onInternal(events: Partial<IClientInternalEvents>): void {
    this._onAll(events);
  }

  public offInternal<K extends keyof IClientInternalEvents>(eventName: K, listener?: IClientInternalEvents[K]): void {
    this._off(eventName, listener as Listener | undefined);
  }

  public emitInternal<K extends keyof IClientInternalEvents>(
    eventName: K,
    ...args: Parameters<IClientInternalEvents[K]>
  ): void {
    vimp.emit(eventName, ...args);
  }

  /** Like `emitInternal`, and listeners subscribed later receive these arguments immediately. */
  public emitInternalSticky<K extends keyof IClientInternalEvents>(
    eventName: K,
    ...args: Parameters<IClientInternalEvents[K]>
  ): void {
    this._sticky.set(eventName, args);
    vimp.emit(eventName, ...args);
  }

  public clearInternalSticky<K extends keyof IClientInternalEvents>(eventName: K): void {
    this._sticky.delete(eventName);
  }

  public emitPlayerSpawn(player: IPlayer): void {
    const event = ClientInternalEventName.PlayerSpawn;
    if (this._playerSpawnListeners.length === 0) {
      this.emitInternalSticky(event, player);
      return;
    }

    this.clearInternalSticky(event);
    this.emitInternal(event, player);
  }

  public onServer(events: Partial<IServerToClientEvents>): void {
    this._onAll(events);
  }

  public offServer<K extends keyof IServerToClientEvents>(eventName: K, listener?: IServerToClientEvents[K]): void {
    this._off(eventName, listener as unknown as Listener | undefined);
  }

  public emitServer<K extends keyof IClientToServerEvents>(
    eventName: K,
    ...args: Parameters<IClientToServerEvents[K]>
  ): void {
    this._warnEntityArgs(eventName, args);
    try {
      vimp.emitServer(eventName, ...args);
    } catch (error) {
      // VIMP refuses synchronously (e.g. RangeError over the event size limit); keep the reason, name the event.
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`VIMP refused to send "${eventName}" to the server: ${reason}`);
    }
  }

  public register(event: string, listener: Listener): void {
    if (event === ClientInternalEventName.PlayerSpawn) {
      this._onAll({ [event]: listener });
      return;
    }
    vimp.on(event, this._wrap(event, listener));
  }

  public unregister(event: string): void {
    this._off(event);
  }

  public hasListeners(event: string): boolean {
    return (this._wrapped.get(event)?.size ?? 0) > 0;
  }

  /** `onChange` runs now and whenever `event` gains its first or loses its last listener. */
  public watchListeners(event: string, onChange: (listening: boolean) => void): void {
    this._listenerWatchers.set(event, onChange);
    this._listening.delete(event);
    this._notifyListeners(event);
  }

  private _notifyListeners(event: string): void {
    const watcher = this._listenerWatchers.get(event);
    if (!watcher) return;
    const listening = this.hasListeners(event);
    if (this._listening.get(event) === listening) return;
    this._listening.set(event, listening);
    watcher(listening);
  }

  /** Entity wrappers reach the server as empty objects; say so once per event instead of sending `{}` silently. */
  private _warnEntityArgs(event: string, args: readonly unknown[]): void {
    if (this._warnedEntityArgEvents.has(event)) return;
    const hasEntity = args.some((arg) => {
      if (typeof arg !== "object" || arg === null || Array.isArray(arg)) return false;
      const proto: unknown = Object.getPrototypeOf(arg);
      return proto !== Object.prototype && proto !== null && "remoteId" in arg;
    });
    if (!hasEntity) return;
    this._warnedEntityArgEvents.add(event);
    console.warn(`[VIMPEventsManager] emitServer("${event}"): entity wrappers are not serialized; pass remoteId.`);
  }

  private _warnRageRawEvent(event: string): void {
    if (!RAGE_RAW_EVENT_REPLACEMENTS.has(event) || this._warnedRawEvents.has(event)) return;
    this._warnedRawEvents.add(event);
    const replacement = RAGE_RAW_EVENT_REPLACEMENTS.get(event);
    console.warn(
      `[VIMPEventsManager] onRaw("${event}") is a RAGE event: VIMP never fires it or passes other arguments. ` +
        (replacement ? `Subscribe to "${replacement}" via onInternal instead.` : "There is no VIMP counterpart."),
    );
  }

  private _onAll(events: object): void {
    for (const [event, listener] of Object.entries(events) as [string, Listener | undefined][]) {
      if (!listener) continue;
      const wrapped = this._wrap(event, listener);
      vimp.on(event, wrapped);
      if (event === ClientInternalEventName.PlayerSpawn) {
        this._playerSpawnListeners.push(listener);
      }
      const sticky = this._sticky.get(event);
      if (sticky) wrapped(...sticky);
      this._notifyListeners(event);
    }
  }

  private _off(event: string, listener?: Listener): void {
    const wrappers = this._wrapped.get(event);
    if (listener) {
      const stack = wrappers?.get(listener);
      vimp.off(event, stack?.pop() ?? listener);
      if (stack?.length === 0) wrappers?.delete(listener);
    } else {
      vimp.off(event);
      this._wrapped.delete(event);
    }
    this._notifyListeners(event);
    if (event !== ClientInternalEventName.PlayerSpawn) return;

    if (!listener) {
      this._playerSpawnListeners.length = 0;
      return;
    }

    const index = this._playerSpawnListeners.lastIndexOf(listener);
    if (index !== -1) {
      this._playerSpawnListeners.splice(index, 1);
    }
  }

  private _wrap(event: string, listener: Listener): Listener {
    const wrapped: Listener = (...args) => {
      try {
        listener(...args);
      } catch (error) {
        console.error(`[VIMPEventsManager] handler for "${event}" failed:`, error);
      }
    };
    let wrappers = this._wrapped.get(event);
    if (!wrappers) {
      wrappers = new Map();
      this._wrapped.set(event, wrappers);
    }
    const stack = wrappers.get(listener);
    if (stack) stack.push(wrapped);
    else wrappers.set(listener, [wrapped]);
    return wrapped;
  }
}
