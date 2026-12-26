import {
  type RockSandboxConnection,
  type RockSandboxPlayerDisconnectContext,
  type RockSandboxServer,
  type RockSandboxServerBuiltinEvents as HostEvents,
} from "@rock-sandbox/types/server";
import {
  ServerInternalEventName as Event,
  type IPlayerConnection,
  type IPlayerQuitSnapshot,
  type IServerInternalEvents,
} from "../../common/events/types";
import { wrapColshape } from "../../../entities/rock-sandbox/colshape/RockSandboxCylinderColshape";
import { nativePlayerPosition, wrapPlayer } from "../../../entities/rock-sandbox/player/RockSandboxPlayer";
import { wrapVehicle } from "../../../entities/rock-sandbox/vehicle/RockSandboxVehicle";
import { isSecureTransport, verifiedSubject } from "../../../internal/rockSandboxSecurity";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

const connections = new WeakMap<RockSandboxConnection, IPlayerConnection>();

function wrapConnection(connection: RockSandboxConnection): IPlayerConnection {
  const cached = connections.get(connection);
  if (cached) return cached;
  const wrapped = Object.freeze<IPlayerConnection>({
    name: connection.name,
    setName(name) {
      const native = connection as RockSandboxConnection & Pick<IPlayerConnection, "setName">;
      if (!native.setName) return rockSandboxNotImplemented("server", "RockSandboxConnection.setName");
      native.setName(name);
    },
    ip: connection.ip ?? "",
    profileId: connection.profileId,
    isSecure: isSecureTransport(connection),
    verifiedId: verifiedSubject(connection),
    reject: connection.reject,
    setPosition: (position) => connection.setPosition(nativePlayerPosition(position)),
    setHeading: connection.setHeading,
    setDimension: connection.setDimension,
    setHealth: connection.setHealth,
    setArmour: connection.setArmour,
    freezePosition: connection.freezePosition,
    setPassiveMode: connection.setPassiveMode,
    setLoadout: connection.setLoadout,
  });
  connections.set(connection, wrapped);
  return wrapped;
}

const snapshots = new WeakMap<RockSandboxPlayerDisconnectContext, IPlayerQuitSnapshot>();

function quitSnapshot(context: RockSandboxPlayerDisconnectContext): IPlayerQuitSnapshot {
  const cached = snapshots.get(context);
  if (cached) return cached;
  const { x, y, z } = context.snapshot.position;
  const snapshot = Object.freeze({ ...context.snapshot, position: Object.freeze({ x, y: -z, z: y }) });
  snapshots.set(context, snapshot);
  return snapshot;
}

// Outside a typed bridge we only store and compare functions, never invoke them.
type Listener = (...args: never) => void;
interface Bridge {
  native: string;
  wrap(handler: Listener): Listener;
}

// Both SDK events use the same host event. Keep the compatibility notification
// after every quit handler, even when it was subscribed first.
const disconnected = new WeakMap<RockSandboxServer, Listener[]>();

function bridge<K extends keyof IServerInternalEvents, N extends keyof HostEvents>(
  event: K,
  native: N,
  invoke: (handler: IServerInternalEvents[K], ...args: HostEvents[N]) => ReturnType<IServerInternalEvents[K]>,
): [string, Bridge] {
  const wrappers = new WeakMap<Listener, Listener>();
  function wrap(handler: Listener): Listener {
    const cached = wrappers.get(handler);
    if (cached) return cached;
    // Reuse the adapter by identity so the native registry owns duplicate/off semantics.
    const wrapper = invoke.bind(undefined, handler as IServerInternalEvents[K]);
    wrappers.set(handler, wrapper);
    return wrapper;
  }
  return [event, { native, wrap }];
}

// Return every listener's result directly to the host. A local emit would
// lose promises and let one throw skip the remaining listeners.
const bridges = new Map([
  bridge(Event.PlayerConnecting, "playerConnecting", (handler, connection) => handler(wrapConnection(connection))),
  bridge(Event.PlayerConnected, "playerConnected", (handler, player) => handler(wrapPlayer(player))),
  bridge(Event.PlayerQuit, "playerDisconnected", (handler, player, context) =>
    handler(wrapPlayer(player), context.exitType, context.reason, quitSnapshot(context)),
  ),
  bridge(Event.PlayerDisconnected, "playerDisconnected", (handler, player) => handler(wrapPlayer(player))),
  bridge(Event.PlayerDamage, "playerDamage", (handler, player, attacker, context) =>
    handler(wrapPlayer(player), context.healthLoss, context.armourLoss, wrapPlayer(attacker), context),
  ),
  bridge(Event.PlayerWeaponShot, "playerWeaponShot", (handler, player, context) =>
    handler(wrapPlayer(player), context),
  ),
  bridge(Event.PlayerDeath, "playerDeath", (handler, player, reason, killer) =>
    handler(wrapPlayer(player), reason, killer === null ? null : wrapPlayer(killer)),
  ),
  bridge(Event.PlayerEnteredColshape, "playerEnteredColshape", (handler, player, colshape) =>
    handler(wrapPlayer(player), wrapColshape(colshape)),
  ),
  bridge(Event.PlayerLeftColshape, "playerLeftColshape", (handler, player, colshape) =>
    handler(wrapPlayer(player), wrapColshape(colshape)),
  ),
  bridge(Event.PlayerEnterVehicle, "playerEnterVehicle", (handler, player, vehicle, seat) =>
    handler(wrapPlayer(player), wrapVehicle(vehicle), seat),
  ),
  bridge(Event.PlayerExitVehicle, "playerExitVehicle", (handler, player, vehicle) =>
    handler(wrapPlayer(player), wrapVehicle(vehicle)),
  ),
]);

export function onPlayerEvent(api: RockSandboxServer, event: string, handler: Listener): void {
  const binding = bridges.get(event);
  if (!binding) return;
  const wrapper = binding.wrap(handler);
  api.on<string, never>(binding.native, wrapper);
  if (event === Event.PlayerDisconnected) {
    const listeners = disconnected.get(api) ?? [];
    listeners.push(wrapper);
    disconnected.set(api, listeners);
  } else if (event === Event.PlayerQuit) {
    const listeners = disconnected.get(api) ?? [];
    for (const listener of listeners) api.off<string, never>("playerDisconnected", listener);
    for (const listener of listeners) api.on<string, never>("playerDisconnected", listener);
  }
}

export function offPlayerEvent(api: RockSandboxServer, event: string, handler: Listener): void {
  const binding = bridges.get(event);
  if (!binding) return;
  const wrapper = binding.wrap(handler);
  api.off<string, never>(binding.native, wrapper);
  if (event === Event.PlayerDisconnected) {
    const listeners = disconnected.get(api);
    const index = listeners?.lastIndexOf(wrapper) ?? -1;
    if (listeners && index !== -1) listeners.splice(index, 1);
  }
}
