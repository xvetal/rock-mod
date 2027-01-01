# Rock-Mod

Targets RockSandbox **server ABI 65 / protocol 60 / CEF IPC 2**.

Server `peds` now delegate physical NPC creation, native readers/commands,
metadata and destruction. Iterators query native membership and convert RP
coordinates. See [the server NPC contract](../rock-sandbox/docs/server-peds.md)
for supported models, queued state and remaining graphical/content qualification.
Client peds delegate the shared authored/runtime/preview pool and frozen native
metadata reads. `isClientMutable` is false for remote actors, allowing RP server
notifications to accept native model/transform replication without issuing a
forbidden local mutation. Direct remote mutation still throws.

The server assigns a player's model with `setModel(name)` or the full outfit
with `setAppearance(value)`. Client scripts can create independent preview
peds. See [RockSandbox models and appearance](#rocksandbox-models-and-appearance).

Protocol 31 adds native weapon ownership and finite reserves. Rebuild server,
addon and clients together. Later sections retain the
compatibility values of their original validation runs.
Server `player.collisionWithPlayers` and `setCollisionWithPlayers(enabled)`
delegate directly to native code. Other server adapters throw for these APIs.
See [the native contract](../rock-sandbox/docs/player-collisions.md). Earlier
validation sections retain the versions of their original runs.

**Rock-Mod** is a versatile and powerful framework designed for cross-platform mod development for Grand Theft Auto (GTA) servers. **VIMP** is the primary and recommended multiplayer platform; **RageMP**, **AltV**, **Mock** and **RockSandbox** are also supported.

### Installation

To get started, simply install the package:

```bash
npm install rock-mod
```

`npm ci` also builds this checkout. The `prepare` step generates `dist`
when npm installs the SDK from a Git commit, before it packs the files.
Run `npm run build` again after editing the sources.

```sh
npm ci
```

`rock-mod@2.21.0` adds [Android HUD touch regions and native buttons](#android-hud-touch-regions-and-native-buttons),
`game.camera.setWorldRenderingEnabled()` and scripted `camera.setStudioSubject()`.
`rock-mod@2.20.0` added [checked live moves and returns](#checked-live-moves-and-returns).
These methods require an ABI 65 server and addon.
`rock-mod@2.19.0` added [server player line of sight](#server-player-line-of-sight)
and [restoration of a saved death](#restoring-a-saved-death) on RockSandbox.
`rock-mod@2.18.0` added `game.ui.isPauseMenuActive()` to the client. The
[active world map](#active-world-map) is available on both
the server and client. The generated declarations import named types from
`@rock-sandbox/types` without installing ambient globals. The SDK works with
`0.13.0`, `0.14.0`, `0.15.0`, `0.16.0`, `0.17.0`, `0.18.0` and `0.19.0`.
Use `0.19.0` for the native HUD touch, world rendering and studio camera declarations.

For [server-owned appearance](#rocksandbox-server-appearance), rebuild the
RockSandbox server, native addon and clients together. Check for
`clearHairColor()` at runtime: the ABI and protocol numbers alone do not indicate support.
The [catalog](#rocksandbox-appearance-catalog), [readiness](#client-appearance-readiness),
[portraits](#client-ped-portraits) and `game.ui.setOverlayVisible` require
a matching client. Installing the SDK does not update the native runtime.

### Client shutdown

`rockMod.onStopping(handler)` registers a `clientStopping` listener on a
RockSandbox client with native `rockSandbox.onStopping()` support. It
returns `false` without subscribing on
other platforms or when the native hook is absent. Return the cleanup
promise so the [client runtime](../rock-sandbox/docs/client-js.md#client-shutdown)
can wait within its shared deadline. This is local cleanup, not a way to send
one last packet or save player progress.

### Usage

On the server-side, initialize Rock-Mod with the appropriate multiplayer type:

```typescript
const rockMod = await RockMod.create({
  multiplayer: "VIMP", // recommended; also supports "RageMP", "AltV", and "Mock"
});
```

Entity managers expose a read-only `count` for the members of `iterator.all()`.
For example, `rockMod.players.count` is the current player count, not the
server's `maxPlayers` limit. RockSandbox reads native counts without creating
handles; on older hosts it uses the corresponding native list.

On the RockSandbox client, `players.count` includes the local player and
players outside stream range. Use `player.isConnected` for roster membership
and `player.isExists` for visibility. A retained player reports `isConnected`
as `false` by the time `rm::playerDisconnected` runs. Other client counts
follow their own pools: vehicles, objects, local and streamed peds, and script
cameras. Unsupported pools throw rather than reporting a misleading zero.

### Multiplayer Types

Rock-Mod recognizes five multiplayer types:

1. **VIMP** - Primary and recommended platform for developing mods for VIMP servers
2. **RageMP** - For developing mods for RageMP servers
3. **AltV** - For developing mods for AltV servers
4. **Mock** - For testing and development without multiplayer dependencies
5. **RockSandbox** - Native server and client scripting, including player models, local character previews and the browser bridge

### RockSandbox scaffold

Select `RockSandbox` on the server:

```typescript
import { RockMod } from "rock-mod";

const rockMod = await RockMod.create({ multiplayer: "RockSandbox" });
```

On the client, import `RockMod` from `rock-mod/client` and use the same option.
Initialization requires no game runtime and creates explicit platform managers.
Structural components such as `net.events`, `net.rpc`, `net.dataHandler` (client only)
and entity manager iterators are accessible.

When bundling the client with Rollup, call `RockMod.create()` inside an async
startup function rather than awaiting it at module scope. The platform factory
loads via dynamic import and can depend on the entry module finishing first.

On the server, `net.events.onInternal`, `offInternal` and `emitInternal` use
the embedded RockSandbox runtime. Creating RockMod itself still works without a host.
After updating the native API, rebuild the server bundle in rock-sandbox:

```sh
python3 scripts/nodejs.py build
```

Every SDK player subscription registers its own native callback. On server ABI 54,
throws and rejected promises from gameplay handlers follow `script_errors`
(`stop` by default, or `log`) without skipping other handlers of that event.
The host does not wait for gameplay promises. Explicit `emitInternal` is local:
it passes SDK arguments unchanged, stops at the first synchronous exception and
propagates that same exception to the caller. It does not await promises.

Duplicate subscriptions are independent. Pass the same event name and original
function to `offInternal` to remove the last matching subscription. Changes during
dispatch take effect on the next dispatch, including a nested one.

### RockSandbox player admission

Use a server and addon built for **ABI 62** for all the guarantees below. Older
hosts without admission support do not fire this event. Register
`rm::playerConnecting` before calling `markReady()`. The frozen
`IRockModPlayerConnection` is not a player and has no player ID. The host starts
checks in registration order and waits for **all** returned promises to fulfill
before spawning the player. A rejection, throw or timeout denies only that attempt.

```typescript
rockMod.net.events.onInternal({
  "rm::playerConnecting": async (connection) => {
    if (!connection.isSecure) return connection.reject("Encrypted connection required");
    if (await isBanned(connection.ip)) return connection.reject("Access denied");
    connection.setName(""); // ABI 62: use Player <id> from the first roster.
    connection.setPosition({ x: 12.5, y: 6, z: 40 });
    connection.setHeading(90);
    connection.setDimension(7);
    connection.setHealth(80);
    connection.setArmour(25);
    connection.freezePosition(true);
    connection.setPassiveMode(true);
    connection.setLoadout("empty");
  },
});
```

`name` is the requested name and may be empty. Neither the peer `ip` (`""`
when unavailable) nor the client-supplied `profileId` authenticates an account.
`reject(reason)` takes
1–1024 UTF-8 bytes and denies entry immediately. The first rejection wins.
Initial settings use SDK Z-up coordinates, degrees, an unsigned 32-bit dimension,
health 1–100 and armour 0–100. The last valid setting per field wins. Calls after
the decision cannot change a player. Only RockSandbox provides this event
(ABI 51, IP from 52, initial settings from 53). With no admission listeners
the host uses its normal synchronous join path.

ABI 58 applies the movement lock, passive mode and loadout before the first
snapshot, without queuing live player commands. Both flags require primitive
booleans and default to `false`. Neither disarms the player. Use `"empty"` for
no weapons or ammunition, or `"default"` to use the server's `default_loadout`
(also used if omitted). The server starts players unarmed unless configured
otherwise. Passive mode blocks weapon damage in both directions.

### Server connection security

RockMod 2.10.0 adds two read-only properties to `IRockModPlayerConnection` and
`IRockModPlayer`. The SDK reads them from RockSandbox server ABI 57:

| RockSandbox transport                      | `isSecure` | `verifiedId`            |
| ------------------------------------------ | ---------- | ----------------------- |
| Development (unencrypted)                  | `false`    | `null`                  |
| Encrypted with an anonymous HTTPS ticket   | `true`     | `null`                  |
| Encrypted with an external identity issuer | `true`     | Issuer's decimal string |

`isSecure` confirms the transport, **not** a signed-in account. For modes that
handle credentials, [require HTTPS on the client](../rock-sandbox/docs/secure-connections.md)
as well as checking `isSecure` before admission. Keep `verifiedId` as a string:
it can exceed the JS safe integer range and is scoped to the issuer. Never
substitute `profileId`, `socialClub` or an IP for a missing verified identity.
On disconnect read the properties from the original player, not the quit snapshot.

Older hosts without these fields and the RAGE:MP, alt:V and VIMP adapters report
`false` and `null` (no security guarantee). Mock defaults to the same values.
Use `RockModTesting.simulatePlayerConnect({ isSecure: true })` for anonymous
encrypted tests, or include `verifiedId: "42"` for a verified session.

### RockSandbox player events

With RockSandbox server ABI 49, players enter the script roster on their first
publication. A connection removed before that produces neither join nor leave.
Queries, native events, and SDK events share player identity through the wrapper.
Late subscriptions receive future transitions; use `players.iterator.all()` for
existing players.

Synchronous handlers read the player publication queued with their event.
Inside `rm::playerConnected`, `isExists` is true and `name` and `position`
are readable even if delivery was delayed. Check `isExists` after an `await`
before acting on the player. With ABI 50, `rm::playerQuit` and
`rm::playerDisconnected` receive the original wrapper with readable final
values. Lookup returns null and `isExists` is false.

`rm::playerDeath(player, reason, killer)` forwards native deaths from
`setHealth(0)` and combat. The reason is **0** for scripted health zero or
the unsigned GTA weapon hash for combat, including `weapon_unarmed` for bare hands.
The killer is null for scripted deaths and the actual wrapped attacker for combat,
even if already disconnected when delivered. Both supplied handles preserve
identity; the bridge never looks them up again or computes gameplay data.

Native `playerDeath` additionally supplies a fresh frozen historical context with
exact bigint `life` and `tick`. SDK keeps its existing three-argument signature.
Player getters read the event's publication, which may include a subsequent
respawn or removal. The native FIFO delivers a published player's deaths before
its disconnect, including multiple deaths between publications. Repeated assignments
to dead players, protected/nonlethal damage, spawns, moves and policy changes add
no deaths. Late subscriptions do not replay delivered history. Host listeners
follow the [native error policy](../rock-sandbox/docs/nodejs-server.md#script-errors).
There is no polling, filtering or SDK game state.

Entity lifecycle events and full gamemod gameplay persistence remain a later
stage. Offline `--ticks` produces no player events, and shutdown synthesizes no
disconnects. Client events now delegate to the native transport (see below). Native SDK RPC helpers and unsupported game operations still throw an `Error` identifying the platform, side, class and member:

```typescript
import { WeatherTypeEnum } from "rock-mod/shared";

rockMod.world.setWeather(WeatherTypeEnum.RAIN);
// Error: [RockSandbox:server] RockSandboxWorld.setWeather: expected clear, cloudy or overcast as a primitive string
```

The server player manager delegates to native `rockSandbox.players`. It supports
`findByID`/`getByID`, exact `findByName`/`getByName` (the smallest ID wins for
identical names), and `iterator.all()`. Lookups and iteration return the same
wrapper for each connected native player. `find*` returns `null` when absent;
`get*` throws. Iterator membership is captured when `all()` is called.

`player.ip` returns the server-observed IPv4 or IPv6 address without a port
on RockSandbox server ABI 52 and later, including on retained disconnected
handles. Older hosts return `""` (address unavailable). A shared address is
not proof of identity.

`player.socialClub` directly returns native `player.profileId`, formatted as
`rock-sandbox:profile:<UUID v4>`. This temporary **unverified local profile ID**
survives reconnects/restarts while the native client's `profile-id` file is kept.
Deleting or copying that file changes or shares the identity. It provides no
proof of account ownership and must not enable production remembered-session
authorization. Validation, file persistence and admission belong to RockSandbox;
the SDK only forwards the getter and its errors. Social Club search remains a
stub. Rebuild the server/addon with **ABI 24** and clients with **game protocol 24**.

Players expose `id`, `type`, `isExists`, `name`, and `position`. After disconnect,
server ABI 50 keeps `name`, `socialClub`, `position` and other native values
readable until the host closes, even across a reconnect. Older servers may
throw on state reads after disconnect. Position is a fresh `Vector3D` in
**Z-up** coordinates: engine `(x, y, z)` becomes `(x, -z, y)`. This is a rotation,
not a reflection. Positions already returned remain unchanged. Unsupported mutations, Social Club lookup, dimension/range iterator filters and other managers still
throw their existing stub errors.

`player.kick(reason?)` delegates directly to the native player. It queues removal
on the server thread and returns `undefined`; state changes appear on the next
published snapshot, followed by `rm::playerQuit` and `rm::playerDisconnected`. Repeated requests keep
the first reason, and absent players are ignored. No SDK queue or gameplay state
is added.

Omitted, undefined or empty reasons use `Kicked by server`; other text is
preserved exactly, up to 1024 UTF-8 bytes. Native validation, a full command
queue or an unavailable runtime can throw synchronously. Validation also runs
for absent players. Catching a queue-full error lets the server continue.
Pending commands are discarded during shutdown. Reasons use the reliable
control channel with a one-second delivery interval; a lost connection can
prevent delivery. Server and clients must use **game protocol 24**.

`player.setPosition(position)` rotates SDK Z-up `(x, y, z)` into engine
`(x, z, -y)` and delegates to the native handle. Native validation and errors
propagate unchanged. It copies coordinates into the same bounded FIFO as kick;
repeated moves remain separate commands. Reads change after the next successful
host publication, including passes without a physics tick. Numeric coordinates
must remain finite and strictly below 1,000,000 in magnitude after `f32`
conversion. Invalid arguments, a full queue or a closed runtime throw
synchronously; a valid request for an absent player is ignored.

The native operation clears velocity, movement, ladder state and old controls,
preserving ID, wrapper identity, health, weapon, ammunition and life. A seated
player is detached without moving the car or other occupants; a driver stops
applying previous car commands. Dead players keep disabled physics and their
death deadline, with automatic respawn anchored at the new point. No extra
lifecycle events are emitted. Clients correct on the next regular simulation
snapshot; simulation pauses delay correction until resumption. Later physics,
terrain loading and world-bound recovery still apply. Other entity types retain
their existing `setPosition()` stubs. Other unsupported mutations remain stubs.

`player.health` and `player.isDead` directly read the native state, which shows
the script's own queued writes at once (see the RockSandbox types).
There is no SDK calculation or cached life state. Both retain their final
values until runtime shutdown on ABI 50, like native position.

RockSandbox ABI 61 exposes `await player.spawnSafe(position, dimension, radius)`.
The optional method is present only on supporting hosts. It converts both the
requested and resolved centres between SDK Z-up and engine Y-up coordinates.
Pass `null` for the authored start and an integer radius of 0–4 metres.
On success the server has already spawned the player in that dimension;
`null` means no placement, departure or cancellation. Freeze and passive mode
are preserved. Do not follow this with `spawn()` or substitute an unchecked
spawn if the method is missing.

#### Restoring a saved death

On RockSandbox ABI 63 or later, use `await player.restoreDeadSafe(position, dimension, radius)`
for a character saved dead. Set heading and armour while still alive in isolation.
Pass an explicit SDK Z-up body centre, not `null`, and an integer radius of 0–4 metres.
The returned centre is also Z-up. A miss returns `null` without changing the player.
This method shares the pending request slot with `spawnSafe`.

On success the first snapshot in the destination already shows a dead player
with automatic respawn disabled. The host retains freeze and passive mode and
does not emit another death. Check that the method exists before use. The SDK
never substitutes `spawnSafe()` followed by `setHealth(0)`.

#### Server player line of sight

RockSandbox ABI 64 exposes `checkLineOfSight` on server players. The SDK
passes the original native target handle and a server-chosen range in metres
(greater than 0, at most 16). It does not look up a player by ID or use
coordinates from the script or camera.

```ts
import type { IRockModPlayer } from "rock-mod";

async function hasSight(observer: IRockModPlayer, target: IRockModPlayer): Promise<boolean> {
  if (!observer.checkLineOfSight) throw new Error("RockSandbox ABI 64 required");
  return (await observer.checkLineOfSight(target, 3)) === "visible";
}
```

Only `"visible"` confirms the segment. The other `RockModLineOfSightResult`
values (`"blocked"`, `"ineligible"`, `"unavailable"`) are also truthy strings.
Never allow an action on missing support or an error. Recheck both sessions,
range and permissions after awaiting. One query per observer can be pending,
independently of checked placement. See the [native rules](../rock-sandbox/docs/nodejs-server.md#server-player-line-of-sight).

#### Checked live moves and returns

On RockSandbox ABI 65, `await player.moveSafe(anchor.id, 4)`
relocates a living body near a different player in the same dimension. The radius
is an integer from 1 to 4 metres. The optional method returns `null` on a miss or
a server-only receipt with `position` in SDK coordinates. `move.isCurrent()`
checks its connection and control generation; `await move.returnSafe()` searches
around the actual departure point and returns the chosen SDK position or `null`.
Success consumes the receipt. Neither direction starts a new life. Do not retry
automatically or substitute an unchecked position write. Both directions share
the mover's pending request slot with `spawnSafe` and `restoreDeadSafe`, not
with `checkLineOfSight`.

#### Starting a new life

`player.spawn(position)` rotates SDK `(x, y, z)` into engine `(x, z, -y)` and
calls native spawn. It copies coordinates into the same bounded FIFO and uses
the same validation/errors as movement, without coalescing repeated calls.
Publication is deferred until a successful host pass, including zero-tick passes.
Each execution begins a new life, even for a live player, with **100 health**,
selected weapon and ammunition preserved, weapon holstered, old combat timers
reset and two seconds of simulation-tick protection. It enables the existing
body at the exact point and clears movement, velocity, ladder, old controls and
the previous death anchor. It detaches only this player, preserving car pose,
velocity and other occupants, and stops former driver commands.

IDs and handle/wrapper identities remain stable. Old inputs/actions are excluded
by life/generation; there are no additional lifecycle events. Clients correct on
the next regular simulation snapshot. Automatic respawn defaults to three seconds
and refills only slots with unlimited reloads. Excluded slots stay empty and
host-managed ammunition is preserved.
Gamemod lifecycle integration remains a separate stage. Other entities and
existing platforms keep their behavior. Protocol is **20**.

`player.setHealth(value)` delegates directly to the native handle, with no SDK
validation, clamping, queue or cached state. Native accepts only integer numbers
**0..100** without coercion, throwing synchronously for invalid arguments, a full
queue or a closed runtime. Arguments are validated even for absent players;
valid absent-player calls are ignored. It returns `undefined` and uses the shared
1024-command FIFO without coalescing. Reads show the result at once, by the
world's rules; clients update on the next regular snapshot with the existing equal-tick and pause rules.

Life is checked at execution: dead-player assignments never revive or extend the
death wait. `spawn(point); setHealth(50)` works even when the published player is
dead; `setHealth(0); setHealth(50)` leaves a live player dead. Positive health
preserves movement/velocity, controls, ladder, seat, life/generation, weapon/ammo
and combat timers. Assignments bypass protection while preserving its deadline;
regular damage still respects it.

The first zero starts death with disabled physics, zero movement/velocity and
cleared controls, aim and ladder. RockSandbox records the death anchor and
three-second simulation-tick respawn deadline, increments generation once and
preserves life, loadout and command numbering. A dead occupant keeps their seat
and follows the car; both server and Rust prediction reject dead driver controls.
The car and other occupants are untouched. Automatic respawn retains free-space
checks, which can delay revival inside a car; manual spawn still unseats the
player. A transition to death emits `playerDeath`; no hit event is synthesized.
Pending commands are discarded on stop.

`player.autoRespawn` and `player.setAutoRespawn(enabled)` directly delegate to the
native published getter and queued command, without SDK checks, timers or cached
state. Native accepts only primitive booleans, defaults each connection to **true**,
and validates even for absent players. Invalid/missing arguments, a full queue or
a closed runtime throw synchronously; valid absent-player calls do nothing. The
command returns `undefined` and uses the shared 1024-command FIFO without merging
repeated changes. The final mode remains readable until runtime shutdown on ABI 50.

Turning automatic respawn off leaves dead players waiting for manual `spawn()` or
re-enabling. Enabling preserves the original death anchor and three-second
simulation-tick deadline; if overdue, the engine retries on the next physics tick
using existing free-space checks. A zero-tick pass does not start a life. Manual
spawn works in either mode; policy persists through deaths and manual/automatic
lives. Other admissions do not reset it; a reconnect gets `true`.

Changing policy alone preserves health, life/generation, physics/movement,
controls, ladder/seat, combat state/loadout and death anchor/deadline, without new
events. The native engine owns the policy outside the wire snapshot and client
prediction. Protocol is **20**. The server `IPlayer` interface exposes both
members; RageMP, VIMP, AltV and Mock explicitly throw for these new operations.
Delay configuration and gamemod lifecycle integration remain later stages.

Player queries require the server and addon rebuilt together with **ABI 24**.
ABI 24 also requires the Node-thread interrupt shutdown and actual V8 termination
guard; rebuild the complete Sandbox bundle. Dimensions add public getters/setters and extend game protocol **24**. Closed-host errors and
local exception identity are preserved.

Before networking starts and in offline `--ticks` mode the player list is empty.
The adapter uses one internal `getRockSandbox()` getter for player and event
calls. It reads the current host without validation or caching. Missing hosts
or called methods produce standard JavaScript errors; errors from native
methods propagate unchanged. The gamemod bootstrap validates runtime
compatibility before initialization. Creating RockMod and accessing the
iterator never queries the host.

Unimplemented methods returning `Promise` also throw synchronously when called.
The scaffold does not simulate game state or automatically subscribe to host
events during construction.

### Mock Mode

Mock mode provides a complete mock environment for testing your mods without requiring a multiplayer server. It includes:

- Full entity hierarchy (BaseObject, WorldObject, Entity)
- All entity types (Blip, Colshape, Marker, Object, Ped, Player, Vehicle)
- Type-safe events and RPC system
- In-memory state management
- Player connection simulation

Example using Mock mode for development:

```typescript
import { RockMod } from "rock-mod";

// Initialize in Mock mode
const rockMod = await RockMod.create({
  multiplayer: "Mock",
});

// Subscribe to events
rockMod.net.events.on({
  "rm::playerConnected": (player) => {
    console.log(`Player ${player.name} connected`);
  },
  "rm::playerDisconnected": (player) => {
    console.log(`Player ${player.name} disconnected`);
  },
});

// Register RPC handlers
rockMod.net.rpc.register("getPlayerInfo", (player) => {
  return {
    id: player.id,
    name: player.name,
    position: player.position,
  };
});
```

Example using Mock mode for testing:

```typescript
import { RockMod } from "rock-mod";
import { RockModTesting } from "rock-mod/testing";

// Initialize test environment
await RockMod.create({
  multiplayer: "Mock",
});

// Simulate player connection
const player = RockModTesting.simulatePlayerConnect({
  name: "TestPlayer",
  position: { x: 0, y: 0, z: 0 },
  health: 100,
});

// Test your mod logic here
// ...

// Simulate player disconnection
RockModTesting.simulatePlayerDisconnect(player);
```

### Features

- **Cross-Platform Support**: Write once, run on any supported platform
- **Type Safety**: Full TypeScript support with proper type definitions
- **Entity Management**: Unified API for managing game entities
- **Networking**: Type-safe events and RPC system
- **Testing**: Dedicated testing API through `rock-mod/testing`
- **Modular Design**: Easy to extend and customize

### Documentation

Client-side implementations are available for RageMP, VIMP and RockSandbox.
AltV and Mock remain server-only. Not all shared interface methods are
available on every platform.

Rock-Mod simplifies multiplayer mod development by providing unified tools for managing game entities, networking, and more across different platforms.

### Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### License

This project is licensed under the MIT License - see the LICENSE file for details.

## Player dimensions

The SDK player getter and setter delegate directly to the native handle. Generic
entity dimension methods and iterator dimension filters retain their stubs.

`player.dimension` reads the latest published unsigned 32-bit world number;
`player.setDimension(value)` queues a change in the native FIFO. Only primitive
integers from `0` to `4294967295` are accepted. Invalid arguments, a full command
queue or a closed host throw synchronously, including validation for disconnected
handles. Valid commands for absent players are ignored. Reads change after the
next successful host publication, including a pass without a physics tick.

Dimensions follow VIMP's single-world model. Static map geometry and static
ladders are shared; scene cars and other authored dynamics exist once in world
`0`. Players see, collide with, shoot and use dynamics only in their own world.
The public API changes only players. Native player lookup and the connection
roster stay global; changing visibility emits no lifecycle event.

A real change detaches only that occupant from a vehicle and retires old controls
by advancing the state generation. It preserves identity, position, orientation,
life, health, loadout, combat timers, automatic-respawn policy, walking momentum
and a shared static ladder. The car and its other occupants keep their state.
Setting the current dimension is a complete no-op. Death remains death, with the
same respawn deadline and a new anchor at the current position; automatic respawn
checks free space in the current dimension. Manual/automatic respawns and moves
preserve the dimension; a new connection defaults to `0` unless set during admission.

Snapshots are filtered per recipient. A separate monotonically increasing view
revision advances on every real change, even an away-and-back FIFO sequence
between publications. A new view commits on a full snapshot with a new tick;
older snapshots/events/replies are discarded and future replies wait in a bounded
256-entry queue (overflow disconnects with a diagnostic). Existing same-tick and
pause rules remain; client visibility changes on the next normal simulation
snapshot. Streamed players and cars outside the interest area have no client
instances; their authored descriptions are retained for re-entry. Other scene
dynamics keep the existing dimension-based hiding behavior. The authoritative
world retains one instance of each entity.

Rebuild **server, addon and clients together**: this requires native **ABI 24**
and **game protocol 24** (protocol 18 clients are rejected). ABI 11's safe Node
shutdown and N-API termination handling are retained. Vehicle/object dimension
setters, new host events, client JavaScript and gamemod lifecycle adaptation are
separate stages.

```js
rockSandbox.on("playerConnected", (player) => {
  player.setDimension(42);
  // Reads 42 here already.
  console.log(player.id, player.dimension);
});
```

Server/client streaming uses **game protocol 24** and server/addon **ABI 24**
(the global native player snapshot now holds up to 128 players). Rebuild all
three binaries together. The public scripting API is unchanged: player lookup
and connection/death events remain global, independent of a client's cell-based
interest area. Moving out of view removes client instances, not authoritative
entities or native/SDK handles. Safe Node termination from ABI 11 is retained.

## RockSandbox client events

`net.events.onClient/offClient`, `emitClient/emitAllClients` and
`player.emitEvent` delegate to RockSandbox's native JSON transport. Each incoming
listener uses the host's named `onClient` registry with a wrapped sender. Local
events cannot impersonate clients. `offClient` removes the last matching
subscription by original listener identity.

Messages are connection-scoped and independent of cell streaming/dimensions.
Arguments use standard JSON array serialization: undefined/function/symbol
array entries and nonfinite numbers become null, undefined object fields are
omitted, `toJSON` runs, and cycles/BigInt throw. Native limits are 128 UTF-8 bytes
for names, 32 arguments, 64 KiB JSON and nesting 64. Emit success means queued,
not delivery-confirmed; broadcasts capture current recipients. On ABI 54 the
host logs incoming throws and rejected promises with the message name and player
ID and continues with other listeners and messages, even in `stop` mode.

Rebuild the native server/addon for **ABI 24** and Rust clients for **protocol
21**. Gamemod's existing event-based RPC adapters use this transport; SDK native
RPC helpers and client JavaScript remain unsupported. See the native
[API and queue limits](../rock-sandbox/docs/nodejs-server.md#custom-client-events).

### Active world map

On both `rock-mod` and `rock-mod/client`, `rockMod.world.map` returns the
same frozen snapshot as native `rockSandbox.world.map`. Import the type
`IRockModWorldMap` from either entry point or `rock-mod/shared`.

```ts
const map = rockMod.world.map;
if (map?.id === "playground") {
  // Use the Playground layout.
}
```

`id` is `null` for an unregistered scene. `variant` is nullable and `name`
is for display only. `contentHash` identifies compatible gameplay data,
not the map across releases. Read these values locally, not from a peer.
Client navigation is separate; time and weather commands remain server-only.

Other platforms and standalone runtimes without a project return `null`.
Reading the property on a RockSandbox build without the [native map API](../rock-sandbox/README.md#active-map-in-scripts)
throws `not implemented`. Rebuild the server, addon and client together.

### RockSandbox world time

`rockMod.world.time` and `setTimeHour`, `setTimeMinute`, `setTimeSecond` directly
delegate to native `rockSandbox.world`; the SDK keeps no clock, timer, validation
or fallback state. Native time snapshots are frozen. Strict integer component
ranges are 0..23 / 0..59; writes enter the shared FIFO and getters update after
publication, including passes without a physical tick. Component setters keep
the other fields at execution time and leave the native time mode unchanged.
Select `rockSandbox.world.setTimeMode("external")` when a mod supplies its own
time; returning to `"automatic"` resumes the authored simulation rate without
a jump. Gamemod makes this selection before bootstrap and retains WorldService's
timer. Other platforms/common interfaces stay unchanged; three native weather presets are now supported.
Requires server/addon **ABI 24** and clients **protocol 24**, rebuilt together.
See [native world time](../rock-sandbox/docs/world-clock.md).

### RockSandbox world weather

`world.weather` and `world.setWeather()` delegate to the native world API with
fixed name translations: `CLEAR` ↔ `clear`, `CLOUDS` ↔ `cloudy`, `OVERCAST` ↔
`overcast`. Other values pass unchanged into native validation and throw; rain,
snow and other unsupported types are not replaced by approximate presets. The
SDK keeps no weather state, validation, timers or interpolation.

Native `setWeather()` selects external mode and applies the preset at the next
successful publication, including a pass without a physical tick. Getters retain
the previous snapshot until then. During an automatic transition the getter
reports the target preset. Native `setWeatherMode("external")` holds the mixture;
`setWeatherMode("automatic")` returns to the current simulation forecast phase.
Common SDK interfaces and other platform adapters retain their behavior.
Rebuild server/addon (**ABI 24**) and clients (**protocol 24**) together. See the
[native contract and checks](../rock-sandbox/docs/world-weather.md).

### RockSandbox cylinder colshapes

`colshapes.createCylinder({ position, range, height, dimension, key? })`, ID lookup,
`iterator.all()`, `getParticipants()`, and cylinder ID/type/existence/key/position/
dimension/mutation/destruction delegate to native RockSandbox. The wrapper rotates
SDK `(x,y,z)` to engine `(x,z,-y)` and maps `range` to native `radius`. Handles are
cached by native identity; geometry, membership and queues belong to Sandbox.

Creation returns a searchable handle with initial properties immediately. Later
writes use the shared FIFO and read back after publication. Zones are centered,
test the player's point (including dead/seated players) in the exact dimension,
and create no physics bodies. A native dimension-scoped multilevel cell index
selects candidates before exact geometry checks.

`playerEnteredColshape` and `playerLeftColshape` wrap native handles for each
matching `rm::` subscription. Destruction emits
exits before retirement; getters read the latest state and can already report
absence. Native events retain intermediate transitions and object identity.

Other shapes, iterator filters and `getNetData`/`setNetData` remain explicit stubs.
This requires the rebuilt native server/addon **ABI 24**; game protocol stays 24.

### RockSandbox blips (ABI 24 / protocol 24)

The server blip manager now delegates creation, lookup, iteration, state and its
existing mutations to native blips. SDK `(x,y,z)` becomes engine `(x,z,-y)`;
rotation is unchanged. WeakMap wrappers preserve native identity. No SDK queue
or state cache is added. Palette setters send RGB only, preserving native alpha
at execution time. Unsupported GTA sprites/palette indices and unmappable native
RGB throw synchronously.

Supported sprite mappings: 1 point, 40 house, 52 basket, 59 building, 71 scissors,
72 gear, 73 shirt, 75 needle, 93 glass, 225 steeringWheel, 326 car, 350 houseSale,
361 fuelPump, 437 flag, 446 wrench, 921 pistol. Palette indices: 0, 1, 2, 3, 4, 5,
17, 27, 29, 51, 83. Other iterator filters and client JS remain throwing stubs.
Ground forms use the native marker API below.

Native changes publish after the next successful server pass, including without
a physics tick. Local blips stream by world cells; global bypasses distance but
never dimension. The Rust radar renders named glyphs on a north-up 200m panel.
Server, standalone addon and clients must be rebuilt together.

### RockSandbox ground markers (ABI 24 / protocol 24)

`markers.create`, ID lookup and `iterator.all()` delegate to native markers and
preserve wrapper identity via WeakMap. The 16 gamemod presets map SDK types
`0 -> cone`, `1 -> cylinder`, `27 -> ringArrows`; unsupported types throw a clear
mapping error. Type 27 never implies rotation. Native state, queueing, validation
and retirement stay in RockSandbox. Other platform adapters remain unchanged.

Position and rotation map SDK `(x,y,z)` to engine `(x,z,-y)`; reads use
`(x,y,z) -> (x,-z,y)`. Native angles compose as `Ry(y) * Rx(x) * Rz(z)`. Getters
read fresh published state, with changes visible after a successful host pass,
including one without a physics tick. RGB without alpha resets marker alpha to
255 on create/setColor, preserving existing marker adapter behavior. Blip color
semantics remain unchanged.

Scale 1 means diameter 1 metre and cone/cylinder height 1 metre, with a bottom
anchor. The cone points down, the cylinder is an open wall, and the ring with
arrows lies in XZ. Unlit RGBA uses depth testing and transparency without shadows,
physics, automatic ground alignment, camera alignment or animation. Invisible
markers remain in the native server pool. Cell AOI, dimensions and hysteresis
share the existing annotation stream with blips: one atomic transaction/ACK and
one combined 1/8 bandwidth reserve. Rebuild server/addon and clients for
**ABI 24 / protocol 24**. See [native markers](../rock-sandbox/docs/markers.md).

## Native static objects (ABI 24 / protocol 24)

`rockSandbox.objects.create({ model: "prop_rock_4_b", position: {x: 4,y: 0,z: 4}, collidable: true })`
creates a catalog-backed static object. Defaults: zero rotation, dimension 0,
alpha 255, collisions disabled. The original name/alias is `model`; `modelHash`
is its unsigned JOAAT32 compatibility hash. Collections and handles preserve
identity globally, including pending creations. Initial getters are immediate;
subsequent FIFO changes appear after publication, including passes without ticks.

Use `setPosition`, `setRotation`, `setDimension`, `setAlpha`, `getNetData`,
`setNetData`, `destroy`. Model and collidable are immutable. Metadata is ordinary
JSON: undefined removes, missing returns undefined, snapshots are deeply frozen.
Limits are 32 keys, key size 1..128 UTF-8 bytes, total dictionary JSON 512 bytes,
depth 64, including queued changes. `gameObject:collidable` is ordinary metadata;
physics depends only on the creation option. Server membership is limited to 4096
objects, with separate non-reused IDs and the shared 1024-command queue.

The version 1 catalog lives in `prefabs/objects/catalog.json`; the built-in key
`quarry.rock` has alias `prop_rock_4_b`. The simple rock is approximately 2×1×2 m,
bottom anchored. Static bodies use dimensions and current physical geometry for
combat queries; object rewind and dynamics are not implemented. Channel 7 object
transactions are bounded to 4 MiB; annotations retain their 1 MiB bound. Both
share one eighth of bandwidth, retaining the owner's 32 KiB/s reserve.

SDK objects delegate native state and metadata, with WeakMap wrapper identity.
SDK `model` delegates `modelHash`; position and rotation use `(x,y,z) -> (x,z,-y)`
and inverse `(x,y,z) -> (x,-z,y)`. `setModel`, iterator filters and automatic ground
placement remain unsupported. The optional SDK collidable flag is passed by
gamemod; other platform adapters retain their previous behavior.

Rebuild server, addon and clients together for **ABI 24 / protocol 24**; ABI 19
and protocol 21 are incompatible. See the neighboring rock-sandbox `docs/objects.md`
for the full catalog, physics, transport and verification contract.

## RockSandbox player heading (ABI 24 / protocol 24)

`player.heading` and `player.setHeading(value)` directly delegate to RockSandbox.
The scalar angle uses degrees: 0 faces engine -Z and 90 faces -X; the SDK adds no
axis conversion, normalization, validation, queue or cached state.

The native FIFO publishes the normalized angle after the next successful server
pass, including a zero-tick pass. The body turns without moving the camera or
resetting movement/combat. Bound seated/ladder poses and dead players ignore the
setter; subsequent movement/aim can turn a free body naturally. Strict native
argument, absent-player, closed-runtime and overflow rules remain in effect.
See the [native heading contract](../rock-sandbox/docs/player-heading.md).
Server, addon and clients must be rebuilt together for **ABI 24 / protocol 24**.

## RockSandbox player names (ABI 24 / protocol 24)

`player.setName(name)` delegates directly to native `setName`. The SDK performs
no validation, trimming, uniqueness checks or name caching. The getter reads the
native state, the assigned name at once; changes reach the existing global roster after a server
pass. Native rules allow up to 24 visible Unicode characters and 96 input UTF-8
bytes, trim outer whitespace and restore `Player <id>` for empty names. Rebuild
server/addon for **ABI 24**; protocol remains **24**. See
[the native contract](../rock-sandbox/docs/player-name.md).

## RockSandbox disconnect snapshots

The native `playerDisconnected(player, context)` bridge first emits
`rm::playerQuit(player, exitType, reason, snapshot)`, then
`rm::playerDisconnected(player)`. The exported `IRockModPlayerQuitSnapshot`
contains readonly `id`, `health`, `weaponAmmo`, `position`, `heading` and
`dimension`. Position is coordinate data converted into SDK Z-up space; the
snapshot and nested position are frozen. No player state is cached in the SDK.

Values were captured natively immediately before removal, including preceding
queued commands without a physical tick. Retained wrappers read final native
values without rejoining the roster. Valid commands sent to them do nothing.
The historical quit snapshot retains the selected
weapon's magazine even when holstered. The live `weaponAmmo` getter now includes
finite reserves; the quit snapshot's persistence contract is unchanged.

Subscribe to `rm::playerQuit` alone when you need the reason and snapshot.
`rm::playerDisconnected` is a compatibility notification for the same departure.
On ABI 54 a failed quit handler does not skip the remaining callbacks.
Three-argument quit handlers remain compatible. Other platforms keep their
existing event path and omit the new optional snapshot argument.

Rebuild the native server/addon together for **ABI 50**; protocol **57** is
unchanged. See the [native disconnect contract](../rock-sandbox/docs/player-disconnect.md).

## RockSandbox player metadata (ABI 24 / protocol 24)

Player `getNetData(name)` and `setNetData(name, value)` delegate directly to the
native handle, preserving values and exceptions. JSON serialization, validation,
queueing, immutable published reads and streaming belong to RockSandbox. The SDK
adds no dictionary cache. Other entity stubs and platform adapters retain their
behavior. Keys are 1..128 UTF-8 bytes; native limits are 128 keys / 64 KiB / depth 64. `undefined` deletes and `null` is retained. Reads change only after publication;
death/respawn/visibility changes preserve data until disconnect. Remote Rust
clients receive data separately after physical stream admission. No clothing or
passive-mode effects are implemented. Rebuild server/addon/clients together for
ABI 24 / protocol 24; see [the native contract](../rock-sandbox/docs/player-data.md).

### RockSandbox client events

The optional native client Deno Core/V8 runtime now backs `net.events`. Raw and
internal subscriptions delegate to native local events; server subscriptions use
the separate native server registry. Generic registration subscribes the original
function to both. Unsubscribe, serialization, FIFO, limits and error handling stay
in RockSandbox. The SDK installs one lazy `render` → `rm::render` bridge per host.
Creating RockMod without host globals still succeeds; unrelated client gameplay
operations remain explicit stubs.

Bundle `rock-mod/client` and dependencies into local ESM and pass it to a Linux
x64/glibc client built with `client-js` using `--client-script` and `--connect`.
The smoke bundle in gamemod checks `client:ready` and the genuine authorization
UI envelope without providing a browser. ABI 24 / protocol 24 remain unchanged;
rebuild server and clients for consistent content hashing. Native API declarations
are available at `@rock-sandbox/types/client` and opt-in `/client/global`.

### RockSandbox client browsers

The Linux native browser bridge requires a client bundle built with
`python3 scripts/client_ui.py build --client-js` in rock-sandbox (both
`client-ui,client-js`). `game.browser.createInstance(url)` returns an independent
thin native handle. `create/execute/destroy` retain one primary browser, matching
the VIMP manager; independent pages survive primary replacement. Handles preserve
identity through a WeakMap and delegate execution, liveness, order and destruction.
SDK queues, property caches and readiness logic are absent.

Use `emit` and `getUiTransport()` for direct client ↔ page events without
generating JavaScript:

```ts
// Client script, after RockMod.create({ multiplayer: "RockSandbox" })
const page = rm.game.browser.createInstance("package://ui/index.html");
rm.net.events.onRaw({
  "ui:ready": () => page.emit("inventory:opened", { slots: [] }),
});
```

```ts
// Inside the page, bundled separately from the client script
import { getUiTransport } from "rock-mod/ui";

const transport = getUiTransport();
const showInventory = (data: unknown) => console.log(data);
transport?.on("inventory:opened", showInventory);
transport?.emitClient("ui:ready", null);
// On teardown: transport?.off("inventory:opened", showInventory);
```

`getUiTransport()` returns the current page's `IUiTransport`, or `null` in a
standalone browser or on platforms without native page events. The lookup
does not install listeners, announce the document or wrap arguments in JSON
envelopes. The page chooses when to send `ui:ready` (an application event).
Use `RockSandboxUiBridge` instead if the client expects the `UiBridge` RPC
and channel protocol. Page code needs no engine type imports or global declarations.

On RockSandbox, `page.emit(name, ...args)` targets only that page.
`rm.game.browser.emit` targets only the primary browser and does nothing if
none exists. On RAGE:MP and VIMP, both methods throw a platform-specific error
instead of falling back to `execute`.
RockSandbox handles JSON serialization, delivery order, reloads and errors.
If the page registers listeners after mounting, wait for an application-ready
signal before sending initial state.

The first SDK subscription to `rm::browserDomReady` (or render) installs one bridge
per native host; SDK readiness keeps its existing zero-argument signature.
Native `browserDomReady(browser)` and `browserError(browser,error)` are available
from `@rock-sandbox/types/client`. DOM-ready means the document/bridge is loaded,
not that the application is mounted. Page failures retire the native handle;
uncaught client JS errors retain their existing connection-fatal behavior.

Use `package://ui/index.html` under the native `--ui-root` or an explicitly allowed
loopback Vite origin. The page uses `rockSandboxUI.on/off/emitClient`, declared by
`@rock-sandbox/types/ui` and `/ui/global`. See the
[native API and lifecycle](../rock-sandbox/docs/client-ui.md). Server ABI 24 and
game protocol 24 stay unchanged; helper/client must both use CEF IPC 2.
Creating RockMod without a host still succeeds.

### Android HUD touch regions and native buttons

On a matching RockSandbox client, use a browser instance to opt into
[selective HUD touches](../rock-sandbox/docs/client-ui.md#android-hud-touch-regions).
Full browser input takes priority. The permission is independent of page
visibility and does not change the keyboard or camera settings.

```ts
// Client script
const hud = rm.game.browser.createInstance("package://ui/hud.html");
if (!hud.setInputEnabled || !hud.setHudTouchEnabled) throw new Error("HUD touch support required");
hud.setInputEnabled(false);
hud.setHudTouchEnabled(true);
```

```ts
// Inside the page, after mount
import { getUiTransport } from "rock-mod/ui";

const ui = getUiTransport();
const chat = document.querySelector("#chat")!;
if (ui?.setHudTouchRegions) {
  const publish = () => {
    const r = chat.getBoundingClientRect();
    ui.setHudTouchRegions?.(r.width && r.height ? [r] : []);
  };
  ui.on("viewportChanged", publish);
  window.addEventListener("resize", publish);
  publish();
  // On teardown remove both listeners and call ui.setHudTouchRegions([]).
}
```

`hud.hudTouchEnabled` reads the accepted permission, not device support.
The page method is available only in the Android gameplay WebView. Send
one snapshot of up to 64 `IHudTouchRegion` rectangles in viewport CSS pixels.
`false` means layout is not yet available; `true` means queued. Republish
when buttons move, appear or disappear. No RPC, polling or SDK hit map is involved.

`rm.game.ui.setTouchButtonVisible("secondaryFire", false)` hides the left
attack button and its hit target without hiding `fire` on the right.
The [native button list](../rock-sandbox/docs/client-hud.md#native-touch-buttons)
is typed as `RockSandboxTouchButton` in `rock-mod/client`. `"all"` sets each
gameplay button independently of pause, stick and camera. The call throws
on older RockSandbox clients, RAGE:MP and VIMP. Rebuild the graphical
client for these features; no server or protocol change is needed.

### RockSandbox client storage

`game.storage.getData<T>(key)`, `setData(key, value)`, `removeData(key)` and
`clearData(prefix?)` directly delegate to native `storage.getItem/setItem/removeItem/clear`.
Serialization, validation, quotas, state and persistence stay in RockSandbox.
Reads return independent mutable JSON copies; absent/stored null return null.
Changes are immediately readable. The native-only `await rockSandbox.storage.flush()`
confirms disk persistence without changing the common SDK interface.

Storage uses the existing client profile directory and a namespace derived from
canonical project manifest path plus server IP/port. Reconnect preserves data;
copying/moving a project or changing ports starts a different namespace. Recent
unflushed writes can be lost on a crash. Normal shutdown flushes and joins the
Rust worker with bounded failure reporting. Limits: 4096 keys, 1..1024 UTF-8 bytes
per key, 64 MiB per JSON value, 256 MiB per snapshot, 256 pending flushes.
Corrupt files and writer failures report errors without automatic reset.

Creating RockMod without a host remains supported. Other platforms retain their
existing storage implementations. Gamemod cache/auth integration is a later stage.
Requires optional Linux `client-js`; ABI 24 / protocol 24 / CEF IPC 2 stay unchanged.
See [the native storage contract](../rock-sandbox/docs/client-storage.md).

RockSandbox client `game.keys.isDown/isUp/bind/unbind` directly delegate to
`rockSandbox.keys`. The SDK has no key state, handler registry or repeat logic.
The host uses physical VK codes, first press/release semantics and idempotent
bindings; callbacks remain active while a browser has input, as in VIMP. Native
errors retain their identity. See Sandbox `docs/client-keyboard.md` for focus
cleanup, limits and smoke. ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

### RockSandbox nametags

`game.nametags.setEnabled(enabled)` switches native labels on or off. With
a matching RockSandbox client, use `configure`, `set`, `clear` and `clearAll`
to change only this viewer's labels. Other adapters reject these extensions.

```ts
const tags = sdk.game.nametags;
tags.configure({ mode: "custom", maxDistance: 15, fadeStartDistance: 10 });
// Apply on each stream-in of a remote SDK player. An empty label can still
// show native speech without displaying a name, health or ID.
tags.set(player, {});
tags.set(player, { text: "Mike", showPlayerId: false });
tags.clear(player);
```

In custom mode there is no public-name fallback. The host drops the label on
stream-out, model lease replacement, mode change or disconnect. Changing a
label never changes the public roster. Use `connection.setName("")` in
`rm::playerConnecting` to keep the launcher's nickname out of it from the
start; `connection.name` stays the original request. The server and addon
must both support ABI 62. The game protocol is unchanged.

The client `player.isVoiceActive` getter reads native transmission for the
local player and the native speaker indicator for peers. It is not a key
state. See [native semantics and checks](../rock-sandbox/docs/client-nametags.md).

### RockSandbox hashing

RockSandbox client `utils.hash(value)` directly delegates to
`rockSandbox.utils.hash(value)`. The native method returns unsigned JOAAT32 over
UTF-8 bytes with ASCII case folding (`weapon_unarmed` → `2725352035`), accepting
primitive strings only. Validation, hashing and errors belong to RockSandbox;
the SDK adds no coercion, cache or name lookup. Server utilities retain their
current unsupported status. See [native hashing](../rock-sandbox/docs/client-js.md#native-hashing).
Requires Linux `client-js`; ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

RockSandbox client player lookup by ID/remote ID, local-player lookup and
`iterator.all()` now wrap native confirmed stream handles with WeakMap identity.
IDs/remote IDs are server player IDs; `type` is player and `isExists` delegates.
`getVariable/getSyncedMeta` delegate to native `getNetData`. JSON reads are
detached/deeply frozen; undefined and null remain distinct. Data-handler
registration delegates to the native keyed registry with only player wrapping.
The SDK adds no metadata state, polling, queue or handler registry. Filters,
remaining gameplay fields and other entity types remain unsupported. See
[native lifecycle, limits and checks](../rock-sandbox/docs/client-player-data.md).
ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

Client `players.findLocalPlayer()` and `getLocalPlayer()` are self-sufficient:
callers do not need a preceding `syncWithMpPool()`. RageMP and VIMP perform their
existing pool refresh inside the lookup, retaining remote wrappers and identity.
VIMP's first local admission, including late admission and reconnect, emits one
sticky `rm::playerReady`; refreshing an existing local player does not repeat it.
Before admission `findLocalPlayer()` returns null and `getLocalPlayer()` throws.
RockSandbox keeps its direct native `players.local` lookup with WeakMap identity;
no SDK pool, scan, polling or extra state is added. Its explicit legacy pool-sync
method remains unsupported. Native read errors propagate unchanged.

Client `player.isLocalPlayer` now delegates directly to the native handle. The
runtime identifies its admitted owner; the SDK adds no ownership state or pool
lookup. Streamed remotes return false; absent/closed handles throw the native
error. Native V8 and real two-client UDP checks cover stream-out, dimension
reentry and reconnect.
The preceding real gamemod/MySQL report
`../gamemod/rock-sandbox-server/diagnostics/connections/20261023-204227-eacc1b71/report.json`
passes this getter and reaches `RockSandboxControlsManager.disableControlAction`
in the first weapon render pass. No client readiness is fabricated. ABI 24 /
protocol 24 / CEF IPC 2 remain unchanged.

Client `game.controls.disableControlAction()` delegates to native controls.
The current native implementation supports weapon category controls `157..165`, reload `45`
and compatibility groups `0..2`, with frame-local last-call behavior. Keyboard
and touch selection share the native filter; SDK validation, queues and state
are not added. All seven control methods delegate; raw keyboard queries ignore
restrictions, normal queries respect them, and digital normal values are 0/1.
Other control IDs and analog axes throw natively.
See [native semantics and checks](../rock-sandbox/docs/client-controls.md).

The preceding real gamemod/MySQL report is
`../gamemod/rock-sandbox-server/diagnostics/connections/20261023-205740-ujkzhin9/report.json`.
Both connections initialize the application and pass weapon selection/reload
restrictions; `RockSandboxPlayer.weapon` is the next first-frame blocker.
`client:ready` is not announced; disconnect/logout/repository cleanup completes.
ABI 24 / protocol 24 / CEF IPC 2 are unchanged. Native V8 and the common Rust
combat-filter test run in bounded child processes; CPU/UDP checks do not validate
CEF or device input.

Client player `weapon`, `isReloading`, `getAmmoInClip()` and
`game.weapon.getWeaponClipSize()` now delegate directly to native weapon state
and the actual project catalog. The runtime owns compatibility hashes, phase,
magazines, prediction/baseline publication and errors; the SDK adds no combat
state or fallback values. Unknown hashes throw; `getWeaponAmmo()` remains
unsupported because the simulation has no separate finite reserve. See
[native semantics and checks](../rock-sandbox/docs/client-weapons.md).

The preceding full-client report is
`../gamemod/rock-sandbox-server/diagnostics/connections/20261023-211837-yz9rh291/report.json`.
Both connections pass native weapon/magazine reads and reach the next fatal
`RockSandboxWorldObject.position` getter in the nametag render pass. The headless
driver now retains real early server events and starts JS after the gameplay
baseline is ready. Original unavailable-browser and scripted-camera diagnostics
remain; no readiness or UI response is fabricated. ABI 24 / protocol 24 / CEF
IPC 2 stay unchanged.

Client `player.position` now delegates to the native simulation snapshot and
converts engine coordinates `(x, y, z)` to a new SDK `Vector3D(x, -z, y)`. No
SDK position state, validation or setter is added; missing/removed/closed native
errors propagate. Native coordinates are detached/frozen and use actual owner
prediction or the latest accepted remote sample, independently of visual
interpolation. See [native semantics and checks](../rock-sandbox/docs/client-player-position.md).

The preceding full-client report is
`../gamemod/rock-sandbox-server/diagnostics/connections/20261023-212903-onx44yit/report.json`.
Both IDs pass the nametag origin position read and then reach the unsupported
ped iterator in `PedRepository.getAll`. No empty collection is substituted.
The real UDP probe retains the original diagnostics and completes disconnect,
logout, repository and private DB/process cleanup. Neither announces readiness.
ABI 24 / protocol 24 / CEF IPC 2 stay unchanged; GPU/device input is unverified.

Client `peds.iterator.all()` and ID lookup use the native pool of authored
NPCs, server-created NPCs and [local previews](#rocksandbox-models-and-appearance).
Remote-ID lookup excludes previews. Only local peds accept mutations.
Wrappers preserve identity and convert native positions and rotations to SDK
coordinates `(x, -z, y)`. Physics, AI and animation tasks remain unsupported
on RockSandbox client peds.

The preceding full-client report is
`../gamemod/rock-sandbox-server/diagnostics/connections/20261023-215516-u_kfnucg/report.json`.
Both IDs pass NPC enumeration and next fail at `RockSandboxPlayer.getBoneCoords`
in the nametag renderer. No readiness or UI response is fabricated; disconnect,
logout and repository/private DB/process cleanup pass. ABI 24 / protocol 24 /
CEF IPC 2 stay unchanged. GPU rendering and Android device behavior remain unverified.

Client player/NPC `getBoneCoords()` directly delegates to the native posed joint.
Only offsets `(x,y,z) -> (x,z,-y)` and returned points `(x,y,z) -> (x,-z,y)` are
converted. The SDK keeps no skeletal state or fallback offsets. See
[the native contract and verified CPU/UDP scope](../rock-sandbox/docs/client-bones.md).

Client `game.ui.hideHudComponentThisFrame(id)` directly delegates to
`rockSandbox.hud.hideComponentThisFrame(id)`. The Rust runtime owns the reset and
the actual HUD renderer consumes the accepted frame mask.
`game.ui.displayRadar(display)` directly delegates to
`rockSandbox.hud.setRadarVisible(display)`. The native per-connection flag persists
between frames and resets at runtime close; it is separate from the HUD mask.
The SDK has no radar state, queue or validation. Unsupported UI methods still throw.
See [native HUD categories](../rock-sandbox/docs/client-hud.md) and
[radar semantics and checks](../rock-sandbox/docs/client-radar.md).
The latest full gamemod/MySQL report is
`../gamemod/rock-sandbox-server/diagnostics/connections/20261024-004750-3ilg6rse/report.json`:
both IDs pass native camera, focus, HUD and radar calls and then require real CEF for application browser
creation. Neither announces `client:ready`. Cleanup passes; GPU qualification
is deferred. ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

RockSandbox client cameras now delegate creation, native lookup/iteration,
activation, destruction, transforms, FOV, world targeting and eased rendering to
`rockSandbox.cameras`. Gameplay is a read-only singleton. Wrappers retain WeakMap
identity; positions, directions, rotations and focus velocity convert SDK axes
`(x,y,z) -> (x,z,-y)` and back `(x,y,z) -> (x,-z,y)`.
`game.streaming.setFocusArea/clearFocus/setFocusEntity` delegate local map focus;
`player.handle` and camera handles are opaque native tokens. No SDK camera state,
validation, transitions, handle registry or streaming queues are added. Other
streaming APIs remain unsupported.
See [native camera semantics and checks](../rock-sandbox/docs/client-cameras.md).

RockSandbox `game.cursor.show(freezeControls, state)` delegates to
`rockSandbox.cursor.setVisible(state, freezeControls)`. `getPosition()` wraps an
actual frozen native pixel snapshot in `Vector2D`; headless pointer reads throw.
`game.ui.setPauseMenuActive(toggle)` delegates to native
`ui.setPauseMenuEnabled(toggle)`, following gamemod's use as menu permission:
false closes/blocks the Rust menu; true permits opening without opening it.
`game.ui.isPauseMenuActive()` reads the actual pause menu or settings state
from `ui.isPauseMenuOpen()` each time. This requires a rebuilt RockSandbox
client; a missing native method throws rather than reporting a closed menu.
RageMP and VIMP use their native `isPauseMenuActive()` queries.
No input policy or state is stored in the SDK. Other platforms keep their calls.
See [native input semantics and checks](../rock-sandbox/docs/client-input.md).

`game.ui.setOverlayVisible(section, visible)` delegates to
[`rockSandbox.ui.setOverlayVisible`](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-hud.md#sandbox-overlays).
The `RockSandboxOverlaySection` type is exported from `rock-mod/client`.
These flags persist across frames and reset with the client runtime. They do
not affect the pause menu, browser input, gameplay HUD or radar. Older Sandbox
clients without the native method, RageMP and VIMP throw an explicit error.

```ts
rockMod.game.ui.setOverlayVisible("all", false);
rockMod.game.ui.setOverlayVisible("diagnostics", true); // keep only diagnostics
```

RockSandbox browser handles also expose optional `setInputEnabled(enabled)`;
it delegates the input gate without changing page visibility. After a successful
`game.cursor.show` call, the SDK emits its local `rm::cursorVisibilityChanged`
notification with the visible flag. Gamemod consumes it to switch only its own
application browser between an interactive menu and a HUD that lets input reach
the game. Other browser owners keep their own input flags. This adds no native
API or protocol version; the handle method remains optional for other backends.

RockSandbox `game.camera.setWorldRenderingEnabled(false)` skips drawing the world
behind UI until `true` or disconnect. It calls `rockSandbox.screen.setWorldRenderingEnabled`
without changing fades, input or HUD state. Unsupported hosts throw.

On hosts with studio support, `camera.setStudioSubject(localPed.id)` limits
that scripted camera to the local actor with neutral lighting. Pass `null`
to restore the scene. The method is absent on older clients and other backends.

RockSandbox `game.camera.screenFadeIn/Out(duration)` directly calls native
`screen.fadeIn/Out(duration)`. Required integer milliseconds, interpolation,
interruptions, layer ordering, closed-host checks and reset are native. The SDK
adds no opacity state, timers or validation. See
[native screen fading](../rock-sandbox/docs/client-screen-fade.md).

RockSandbox client players now delegate `dimension`, `heading`, `rotation` and
`forwardVector` to their native handle. Heading/dimension pass through;
rotation/direction convert engine axes `(x,y,z)` to SDK `(x,-z,y)`. No SDK
orientation calculation, state cache, polling or setters are added. Logical
facing, stream lifetime and frozen native snapshots are described in
[the native contract](../rock-sandbox/docs/client-player-transform.md).

RockSandbox `game.graphics.getActiveScreenResolution()` wraps native physical
window dimensions in `Vector2D`. `world3dToScreen2d(position)` converts input axes
`(x,y,z) -> (x,z,-y)` and wraps native normalized coordinates, preserving `null`
and original errors. Projection, camera easing, clipping and viewport changes
are native; the SDK adds no math or cache. See
[native viewport/projection checks](../rock-sandbox/docs/client-projection.md).

RockSandbox `game.raycasting.testPointToPoint` directly wraps native queries:
endpoints convert SDK to engine axes, every ignored entity contributes its
native handle, and flags pass through. Hit position/normal convert back; `null`
and native errors are preserved. Physical/category/dimension filtering remains
native. See [the native raycast contract](../rock-sandbox/docs/client-raycast.md),
including supported flags and local engine build instructions.

`game.gameplay.getGroundZFor3dCoord` casts downward against those physical world
and object surfaces, from one meter above the supplied SDK position to 1000 meters
below it. It excludes actors/vehicles and returns the native hit height converted
to SDK Z. Misses, invalid coordinates and native query failures throw; there is
no fallback height. Native physics has no separate water-height source, so
`waterLevelCheck=true` explicitly throws and `ignoreWater` does not change these
collision-only results. Full Mac gamemod inventory checks exercised this path
through the ordinary drop-position RPC. No native ABI/protocol change is needed.

RockSandbox `game.graphics.drawText(text, position, options?)` directly delegates
to native `screen.drawText`, preserving the original arguments and exceptions.
Defaults, validation, frame limits, formatting and rendering stay native.
Font IDs 0/4 use the shipped proportional font; text is submitted each render,
above the world fade and below browsers. See [screen text](../rock-sandbox/docs/client-text.md)
for scales, color tags, Unicode and limits. ABI 24 / protocol 24 / CEF IPC 2 are
unchanged; GPU/Android device checks remain deferred.

`game.ui.getRadarScreenBounds()` returns native RockSandbox physical UI bounds,
`null` when the latest UI pass has no radar, or the original native error before
layout is available. The adapter adds no geometry calculation or state.
RageMP/VIMP preserve the established GTA calculation formerly in gamemod, using
their own native screen dimensions and safe-zone settings. See
[native radar bounds](../rock-sandbox/docs/client-radar-bounds.md) for publication
timing, layout/visibility and verification. ABI 24 / protocol 24 / CEF IPC 2 stay
unchanged.

Client RockSandbox players now expose native `health` and `isDead` through
direct getters. Latest samples, range, native life phase, stream-out errors and
cleanup belong to RockSandbox; the SDK adds no health adjustment or death
calculation. The existing gamemod player state adapter remains unchanged. See
[client life state](../rock-sandbox/docs/client-player-life.md) for semantics and
real UDP verification. ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

Client `RockSandboxPlayer.name` directly reads the native accepted display name.
The SDK adds no normalization, fallback name, roster, polling or state cache.
RockSandbox owns Unicode rename delivery, stream lease lifetime and native
errors. Existing gamemod player/repository code consumes the getter unchanged.
See [client names and verification](../rock-sandbox/docs/client-player-name.md).
ABI 24 / protocol 24 / CEF IPC 2 remain unchanged.

Client `player.model` reads the accepted roster hash even outside stream
range. Applying [client cosmetics](#rocksandbox-models-and-appearance)
requires current stream membership, not just a roster entry.

Client player `getOffsetFromInWorldCoords(x,y,z)` now delegates to RockSandbox's
native logical body transform. The SDK converts input/output axes and returns
its usual mutable `Vector3D`; it stores no transform or game state. Other entity
stubs and platforms are unchanged. See
[native player offsets](../rock-sandbox/docs/client-player-offsets.md).
ABI 24 / protocol 24 / CEF IPC 2 stay unchanged.

Client player `getWeaponAmmo(hash)` now directly delegates to RockSandbox's
native query. Host-managed totals now include finite reserves; the clip query
remains separate. The SDK does not derive either value or track reserves.
See [native ammunition](../rock-sandbox/docs/client-weapon-ammo.md). The existing
`WeaponService` gamemod path and other platforms stay unchanged. ABI 24 /
protocol 24 / CEF IPC 2 stay unchanged.

Client player `alpha`, `setAlpha`, `resetAlpha` and `setVisible` now directly
use RockSandbox's local native presentation. Validation, state, hierarchy and
material handling remain native. See
[local player appearance](../rock-sandbox/docs/client-player-appearance.md).
Shared entity stubs and other platforms stay unchanged. ABI 24 / protocol 24 /
CEF IPC 2 remain unchanged.

## RockSandbox client collision pairs

Client `player.setNoCollision(otherHandle, thisFrameOnly)` directly delegates
to RockSandbox. Native code owns token validation, the 1024-pair limit, frame
expiry and stream/connection cleanup. These are local prediction overrides;
the separate server `setCollisionWithPlayers()` API controls authority. Damage
rules remain unchanged. Existing gamemod passive-mode calls reach native physics. ABI 25 / protocol 25 /
CEF IPC 2 remains unchanged; rebuild the server, addon and clients together.

## Host-owned player invincibility

Server `player.invincible` and `setInvincible(enabled)` delegate to native
RockSandbox. The strict boolean command uses the existing FIFO; reads change
after publication. New connections default to false, and the policy survives
lives, relocation and dimension changes. Combat damage is blocked, while explicit
`setHealth()` assignments retain their existing behavior. Clients expose only
readonly `invincible`; they cannot grant themselves protection. Other server
adapters explicitly reject these server APIs; existing client adapters are unchanged.
See [the full contract and checks](../rock-sandbox/docs/player-invincibility.md).
Rebuild the server, addon and clients for **ABI 26 / protocol 26**. CEF IPC stays 2.

## Host-owned position freeze

Server `player.frozen` and `freezePosition(boolean)` directly delegate to native
RockSandbox; the client exposes only readonly `frozen`. The shared FIFO preserves
repeated commands and deferred reads. A changed value stops velocity and retires
old control generations, without changing health, collision policy or life.
Seated players retain their seat and follow the car without controlling it.
The policy survives respawns and transfers; explicit host relocation still works.
Other server adapters reject the new operations while their existing client
adapters retain native behavior. See [the contract and checks](../rock-sandbox/docs/player-freeze.md).
Current compatibility is **ABI 29 / protocol 29 / CEF IPC 2**.

## Server-owned full player collisions

RockSandbox's server `player.collisionEnabled` and
`player.setCollision(enabled, keepPhysics)` directly delegate to native state and
commands. The SDK adds no queue, validation, movement rules or property cache.
Other server adapters explicitly reject these new operations; their existing
client APIs retain current behavior. `keepPhysics` retains gravity/free movement
when collision is disabled. Freeze, invincibility and player-pair masks remain
independent. Client writes are not an authoritative override in RockSandbox.
See [native contract](../rock-sandbox/docs/player-body-collisions.md).
Current compatibility is **ABI 29 / protocol 29 / CEF IPC 2**.

## Server-authorized client transforms

Client RockSandbox players now directly delegate `setPosition()` and `setHeading()`;
position converts SDK `(x,y,z)` to engine `(x,z,-y)`. The server SDK directly
exposes native `clientTransformEnabled` and `setClientTransformEnabled(boolean)`.
Other server adapters reject the new permission APIs. No SDK queue, validation,
permission state, polling or input reconciliation is added.
See [native input contract](../rock-sandbox/docs/client-transforms.md), including
ignored ungranted input and one-shot server teleports. Compatibility is
**ABI 29 / protocol 29 / CEF IPC 2**.

## RockSandbox appearance catalog

The Sandbox-only extension reads the native pack without creating a player
or a preview ped. Use global drawable IDs, not indices into the returned lists.

```ts
import { RockSandboxAppearanceManager } from "rock-mod/client";

const appearance = new RockSandboxAppearanceManager();
const result = appearance.getCatalog();
if (result.status === "ready") {
  const model = result.catalog.models.mp_f_freemode_01;
  const styles = model?.components[2]?.filter((style) => style.tintableTextures?.includes(0));
}
```

Retry on a later frame only for `loading`. `unavailable` means there is no
pack or catalog source; `error` means initialization failed. Older hosts
without this API throw `not implemented`. The SDK returns the native frozen
snapshot without caching or translating values.

For server validation, import `IRockSandboxAppearanceCatalog` as a type from
`rock-mod/shared` and load a trusted [offline catalog export](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-appearance-catalog.md).
Compare `version`, not `packVersion`, across desktop and mobile.

## RockSandbox models and appearance

On both sides, `player.model` and `ped.model` return the unsigned native
`modelHash`. **Pass a name, not a hash**, to `setModel(name)`.

- **Server:** `player.setModel(name)` assigns a [registered model](https://github.com/runvane/rock-sandbox/blob/dev/docs/server-player-model.md)
  for the connection. Use [server appearance](#rocksandbox-server-appearance)
  to replicate the face, clothes, props and tattoos to players in range.
- **Client:** cosmetic setters change only this client's view of streamed
  players and local preview peds. Server outfits take precedence over local
  player cosmetics. `player.setModel()` throws on the client.
  For a ped from the pool, check `ped.isClientMutable` before changing its
  model or appearance. Authored and server-created NPCs are read-only.

### Local preview

With an initialized `rockMod` from `rock-mod/client`, use SDK **Z-up**
coordinates and the local player's current dimension:

```typescript
import { Vector3D } from "rock-mod/shared";

const player = rockMod.players.getLocalPlayer();
const { x, y, z } = player.position;
const ped = rockMod.peds.create({
  model: "mp_f_freemode_01",
  position: new Vector3D(x + 2, y, z),
  rotation: new Vector3D(0, 0, 90),
  dimension: player.dimension,
});
ped.setHeadBlendData(0, 21, 0, 0, 21, 0, 0.5, 0.5, 0, false);
ped.setEyeColor(3);
ped.setComponentVariation(2, 1, 0, 0);
ped.setHairColor(12, 14);
ped.setHeadOverlay(2, 5, 0.8);
ped.setHeadOverlayColor(2, 1, 12, 12);
// Call ped.destroy() when the preview closes.
```

`peds.create()` creates a [local visual actor](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-local-peds.md)
with `remoteId === null`, not a network entity. The limit is 64 per connection.
`ped.setHeadOverlay` takes three arguments; `player.setHeadOverlay` also
requires both color indices.

`mp_m_freemode_01` and `mp_f_freemode_01` have distinct geometry and require
the client's `freemode-clothing` pack. Other models retain cosmetic settings
without drawing freemode customizations. Face features, eye color and face
overlays require a blended head. Hair color needs a tintable texture variant.

On hosts that expose `clearHairColor()`, call it on a local ped or streamed
player to remove both tints without replacing the actor. `setHairColor(0, 0)`
selects actual color indices, not a reset. Check `if (ped.clearHairColor)`
before calling: older hosts and other platforms do not expose this command.
Clearing an already untinted look does not change its appearance revision.

The SDK forwards calls and native errors directly. A ready [catalog](#rocksandbox-appearance-catalog)
describes available choices, not a rendered actor. Setters do not wait for
meshes or textures to load. Neither `isExists` nor a posed bone guarantees
visual readiness. A local preview model change resets head settings, colors, clothes and
props, but keeps tattoos; call `clearDecorations()` to remove them. Remote
player overrides end on stream-out. See the [native appearance reference](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-appearance.md)
for ranges, resource setup and lifecycle.

### Client appearance readiness

On a streamed RockSandbox player or local preview ped, use the native
[appearance readiness API](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-appearance-readiness.md).
Check for both methods on shared SDK handles: older hosts and other platforms
do not expose them. Remote NPCs are not preview peds.

```ts
import type { IRockModPed } from "rock-mod/client";

function watchPreview(ped: IRockModPed) {
  if (!ped.getAppearanceState || !ped.observeAppearance) return;
  ped.setVisible(ped.getAppearanceState().status === "ready");
  return ped.observeAppearance(({ status }) => ped.setVisible(status === "ready"));
}
```

`IRockModAppearanceState` from `rock-mod/client` is a frozen snapshot with an
opaque string `revision` and a `RockModAppearanceStatus` (`loading`, `ready`,
`missing` or `error`). The SDK forwards callbacks, disposers and errors without
polling, caching or synthesizing state. Unsubscribe when leaving the editor.

### Client ped portraits

`rock-mod/client` exports `IRockModPedPortraitOptions` and `IRockModPedPortraitJob`.
Every client ped exposes `renderPortrait()`. On RAGE:MP, VIMP and older
RockSandbox hosts without the native method, the call throws synchronously.
On supported hosts RockMod forwards the native options, errors and job unchanged.

```ts
// `ped` is a newly created local freemode ped; `page` is an existing browser.
try {
  ped.setVisible(false);
  // Apply the character's saved appearance here.
  const job = ped.renderPortrait({ width: 192, height: 224, yaw: -15 });
  // Keep job.cancel for the slot's teardown handler.
  page.emit("slotPortrait", await job.result);
} catch (error) {
  console.warn(error); // Keep the fallback portrait.
} finally {
  ped.destroy();
}
```

Use the returned PNG data URL as the page image's `src`. Keep the ped alive
until the job settles. See [native limits and cancellation](https://github.com/runvane/rock-sandbox/blob/dev/docs/client-local-peds.md#portraits).

## RockSandbox server appearance

The server player returned by `rock.players.getByID(id)` or passed to
`rm::playerConnected` can replace the model and outfit in one command:

```ts
import type { IRockModPlayer, IRockModPlayerAppearanceInput } from "rock-mod";

function dress(player: IRockModPlayer, outfit: IRockModPlayerAppearanceInput) {
  player.setAppearance(outfit);
  player.setHairColor(12, 14);
  return player.getAppearance();
}
```

`setAppearance` requires a registered model **name**, not `player.model`
(the SDK's numeric hash). Omitted fields take their defaults. `getAppearance()`
returns a frozen `IRockModPlayerAppearance` including queued changes. Pass it
back to restore the outfit. `resetAppearance()` restores the current model's
defaults. `eyeColor` reads 255 when the snapshot has `eyeColor: null`.
On a server with native reset support, `player.clearHairColor()` queues
only `hairColor: null`. Check for the method before calling it, as on the
client. Rebuild the server and its addon together.

The [native server contract](https://github.com/runvane/rock-sandbox/blob/dev/docs/server-player-appearance.md)
defines the partial commands, validation and replication. No client handlers
or metadata keys are needed. The SDK does not keep a second copy of the outfit.
Older hosts and other backends do not support the full appearance API.

## Native server weapon control

RockSandbox now supports `giveWeapon`, `setWeaponAmmo`, `removeWeapon`,
`weapon` and `weaponAmmo` through direct SDK delegation. See [the native contract](../rock-sandbox/docs/server-weapons.md).
Ammo assignments are absolute finite totals (magazine + reserve); 1000 means
1000 rounds. The three supported weapon aliases retain the existing SDK names.
Removed weapons cannot fire or reload; host-managed inventory survives respawn.
The offline arsenal is independent of the server's `default_loadout`. Other GTA
weapons, components and client ammo setters remain separate; native RP inventory
reload is described below.
Compatibility is ABI 31 / protocol 31 / CEF IPC 2. GPU/Android device checks
remain deferred. Earlier recorded diagnostics retain their original versions.

## Authoritative inventory weapons

RockSandbox now exposes frozen per-weapon state, exclusive `equipWeapon()`
issuance identities and additive `addWeaponAmmo()` credits. Accepted server shots
carry historical bigint context; client shot notifications come only from local
authoritative results. SDK bridges remain direct. Gamemod uses one inventory SQL
transaction per instantaneous RP reload and persists accepted shots before
logout. See [the API, lifecycle and reproducible check](../rock-sandbox/docs/inventory-weapons.md).
Current compatibility is **ABI 31 / protocol 31 / CEF IPC 2**; rebuild server,
addon, clients, SDK and bundles. GPU and Android device checks remain deferred.

## RockSandbox RP damage

Compatibility: **ABI 32 / protocol 32 / CEF IPC 2**. The server player directly
passes the optional `equipWeapon` damage profile, `setArmour` and passive policy
to native API. `rm::playerDamage(player, healthLoss, armourLoss, attacker?, context?)`
preserves the original three arguments and appends native historical details.
The context is passed unchanged; handlers keep native registry identity. The
death bridge still has three arguments. Client `armour` reads the published state.
Other server platforms explicitly reject the new passive policy while keeping
their existing damage/armour behavior. [Native rules](../rock-sandbox/docs/server-rp-damage.md).

## RockSandbox vehicles

Vehicle creation/lookup, iterator, transforms, dimensions, locks and plates directly
wrap native handles. Player occupancy shares wrapper identity. Client vehicles are
read-only; SDK seats -1..2 translate to native 0..3 and return native player handles.
Positions/rotations use the existing coordinate conversion. Server health/repair and client health reads are native; tuning and client mutation still throw. See [the native contract](../rock-sandbox/docs/server-vehicles.md).
Rebuild against **ABI 34 / protocol 34 / CEF IPC 2**.

## RockSandbox vehicle metadata

Server vehicle `getNetData/setNetData` and client
`getVariable/getSyncedMeta/hasSyncedMeta` directly delegate to native API.
Data handlers wrap the native player or vehicle according to `entityType`, with
independent identity even when numeric IDs coincide. JSON, limits, queues,
readiness and notifications belong to RockSandbox. Engine metadata does not
control physics. Other platforms keep their behavior. Requires **ABI 34 /
protocol 34 / CEF IPC 2**; rebuild bundles.
[Rules and diagnostics](../rock-sandbox/docs/vehicle-metadata.md).

## RockSandbox vehicle seat events

Requires **ABI 35 / protocol 35 / CEF IPC 2**; rebuild server, addon, clients and
bundles. Native host-only `playerEnterVehicle/playerExitVehicle` carry
`(player, vehicle, seat)` on the server and `(vehicle, seat)` for the local player
on the client. A seat transfer is exit(old) then enter(new). Getters read current
state, so delayed handles can already be absent. Prediction and streaming do not
create events; late subscriptions do not replay history.

rock-mod directly bridges server `rm::playerEnterVehicle/playerExitVehicle` and
client `rm::playerEnterVehicle/playerLeaveVehicle`, preserving native
handles and listener identity. Native/server seats are 0..3, SDK client seats
-1..2. Queues, validation and authoritative transitions belong to RockSandbox.
[Delivery, lifetime and tests](../rock-sandbox/docs/vehicle-seat-events.md).

## RockSandbox vehicle health and repair

Requires **ABI 36 / protocol 36 / CEF IPC 2** and joint server/addon/client/bundle
rebuild. Native server `bodyHealth/engineHealth` start at 1000. Setters accept
primitive finite numbers 0..1000 (fractions use f32); `repair()` restores both to
1000 as one deferred FIFO command. Repair preserves pose, motion, seats and the
engine switch. Zero engine health gates native traction. Client access is
readonly, and SDK methods directly delegate without validation or state.
Automatic damage, deformation and destruction remain unsupported. See
[the complete native contract](../rock-sandbox/docs/vehicle-health.md).

RockSandbox's `RockSandboxPlayerPropsManager` client extension delegates native
visual props on player bone IDs with the usual SDK axis conversion. It does not
create GTA bone indices, maintain render state or expose GameObject handles.
See [the native contract](../rock-sandbox/docs/player-props.md).

## RockSandbox headlights

**ABI 38 / protocol 38 / CEF IPC 2** adds server `headlightMode` and
`setHeadlightMode("auto" | "off" | "low_beam" | "high_beam")`, plus readonly
client `headlightMode` and `lightsState` derived from native published state.
The SDK delegates without caching desired modes, coercion or error replacement.
Other platforms explicitly reject the new mode API. Existing backend lighting
behavior is unchanged. Rebuild native server/addon/clients and SDK bundles together.
[Policy and checks](../rock-sandbox/docs/vehicle-headlights.md).

## RockSandbox indicators

**ABI 39 / protocol 39 / CEF IPC 2** adds server `setIndicatorMode` with
`off | left | right | hazard`, and readonly server/client `indicatorMode` and
`indicatorPhaseOn`. The SDK delegates directly; the native clock owns blinking
and native streaming owns lifetime. Other backends retain their current behavior
and explicitly reject the new mode API. Rebuild all native and SDK/RP bundles.
[Signal policy and checks](../rock-sandbox/docs/vehicle-indicators.md).

## RockSandbox player lifecycle

Player lookup and iteration use the accepted native connection roster, including
players outside current visibility. `isExists` still requires stream membership;
position and other physical state are never synthesized. Name/model identity
remains readable for connected players. Native lifecycle observations provide
`rm::playerConnected`, `rm::playerDisconnected`, `rm::playerReady` and player
`rm::entityStreamIn/Out`, including a baseline for late subscribers. Unsubscribing
releases its exact native observer. A model replacement or visibility reset emits
out/in without a fake disconnection. Native readiness does not assert UI readiness.
Rebuild native clients and SDK/RP bundles together; server protocol/addon/CEF IPC
are unchanged. [Contract and checks](../rock-sandbox/docs/client-player-lifecycle.md).

## RockSandbox entity lifecycle and client objects

`rm::entityStreamIn/Out` also delegates actual vehicle, authored ped and server
object stream leases. Native IDs are namespaced by entity type; local preview peds
are excluded. Late subscribers get a current baseline, replacement bodies/models
release the old lease first, and ordinary state updates do not restream.
The client object iterator/lookups expose accepted native server objects with
readonly model, transform, alpha, metadata, physical handles and offset queries.
SDK axis conversion and native error identity are preserved. Local object
creation and client mutation/attachments remain explicitly unsupported.
No wire/ABI/IPC change; rebuild native clients, types, SDK and RP together.
[Contract and checks](../rock-sandbox/docs/client-entity-lifecycle.md).
