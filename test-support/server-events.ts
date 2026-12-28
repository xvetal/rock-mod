import {
  RockMod,
  type IRockModPlayerConnection,
  type IRockModPlayer,
  type IRockModSafeMove,
  type IRockModVector3D,
  type RockModLineOfSightResult,
} from "rock-mod";

const events = RockMod.instance.net.events;

function readSecurity(session: IRockModPlayerConnection | IRockModPlayer): [boolean, string | null] {
  return [session.isSecure, session.verifiedId];
}

const check = async (connection: IRockModPlayerConnection) => {
  const [secure] = readSecurity(connection);
  if (!secure) return connection.reject("Encrypted transport required");
  if (!connection.name) return connection.reject("Name required");
  await Promise.resolve();
  connection.setName("");
  connection.setPosition({ x: 12, y: 6, z: 40 });
  connection.freezePosition(true);
  connection.setPassiveMode(true);
  connection.setLoadout("empty");
};
events.onInternal({ "rm::playerConnecting": check });
events.offInternal("rm::playerConnecting", check);
events.onInternal({
  "rm::playerConnecting": (connection) => {
    // @ts-expect-error the host determines transport security
    connection.isSecure = true;
    // @ts-expect-error the issuer's subject is read-only
    connection.verifiedId = "42";
    // @ts-expect-error the peer address is read-only
    connection.ip = "127.0.0.1";
    // @ts-expect-error a pending connection has no player ID
    connection.id;
    // @ts-expect-error only an admitted player can be restored
    connection.restoreDeadSafe(player.position, 0, 0);
    // @ts-expect-error a pending connection has no body
    connection.checkLineOfSight(player, 3);
    // @ts-expect-error live moves require an admitted player
    connection.moveSafe(player.id, 4);
    // @ts-expect-error the requested nickname never changes
    connection.name = "Player";
    // @ts-expect-error no numeric display names
    connection.setName(1);
    // @ts-expect-error a handler cannot override other admission checks
    connection.accept();
    // @ts-expect-error a boolean is required
    connection.freezePosition(1);
    // @ts-expect-error no string coercion
    connection.setPassiveMode("true");
    // @ts-expect-error no individual weapons in an initial loadout
    connection.setLoadout("pistol");
    connection.setLoadout("default");
  },
});

declare const player: IRockModPlayer;
readSecurity(player);
// @ts-expect-error the platform must support dead restoration
player.restoreDeadSafe(player.position, 0, 1);
if (player.restoreDeadSafe) {
  const result: Promise<IRockModVector3D | null> = player.restoreDeadSafe(player.position, 0, 1);
  void result;
  // @ts-expect-error unlike spawnSafe, restoration has no origin sentinel
  player.restoreDeadSafe(null, 0, 0);
  // @ts-expect-error restoration can miss
  const guaranteed: Promise<IRockModVector3D> = player.restoreDeadSafe(player.position, 0, 0);
  // @ts-expect-error radius is required
  player.restoreDeadSafe(player.position, 0);
}
// @ts-expect-error native commands cannot be replaced
player.restoreDeadSafe = async () => null;
declare const target: IRockModPlayer;
// @ts-expect-error other backends need not provide this method
player.checkLineOfSight(target, 3);
if (player.checkLineOfSight) {
  const result: Promise<RockModLineOfSightResult> = player.checkLineOfSight(target, 3);
  const outcomes: Record<RockModLineOfSightResult, boolean> = {
    visible: true,
    blocked: false,
    ineligible: false,
    unavailable: false,
  };
  void result.then((status) => outcomes[status]);
  // @ts-expect-error the result is not a boolean
  const clear: Promise<boolean> = player.checkLineOfSight(target, 3);
  // @ts-expect-error an ID is not a player
  player.checkLineOfSight(target.id, 3);
  // @ts-expect-error no caller-provided endpoints
  player.checkLineOfSight(target.position, 3);
  // @ts-expect-error a distance is required
  player.checkLineOfSight(target);
  // @ts-expect-error no string coercion
  player.checkLineOfSight(target, "3");
}
// @ts-expect-error the SDK method is readonly
player.checkLineOfSight = player.checkLineOfSight;
// @ts-expect-error the platform must support live moves
player.moveSafe(target.id, 4);
if (player.moveSafe) {
  const result: Promise<IRockModSafeMove | null> = player.moveSafe(target.id, 4);
  void result.then((receipt) => {
    if (!receipt) return;
    const position: IRockModVector3D = receipt.position;
    const current: boolean = receipt.isCurrent();
    const returned: Promise<IRockModVector3D | null> = receipt.returnSafe();
    void [position, current, returned];
    // @ts-expect-error the SDK never accepts a caller-selected return point
    receipt.returnSafe(position);
  });
  // @ts-expect-error a move takes an anchor ID, not coordinates
  player.moveSafe(target.position, 4);
  // @ts-expect-error a checked move may miss
  const guaranteed: Promise<IRockModSafeMove> = player.moveSafe(target.id, 4);
}
// @ts-expect-error an encrypted session can be anonymous
const identity: string = player.verifiedId;
// @ts-expect-error a player cannot upgrade the transport
player.isSecure = true;
// @ts-expect-error a player cannot assign an identity
player.verifiedId = "42";
declare const joined: (value: IRockModPlayer) => void;
events.onInternal({ "rm::playerConnected": joined });
events.emitInternal("rm::playerConnected", player);
events.offInternal("rm::playerConnected", joined);
// @ts-expect-error a player handler cannot receive a pending connection
events.offInternal("rm::playerConnecting", joined);
// @ts-expect-error the event name is still checked
events.offInternal("rm::playerConnecing", check);
// @ts-expect-error a player is required
events.emitInternal("rm::playerConnected");
