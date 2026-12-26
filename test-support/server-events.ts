import { RockMod, type IRockModPlayerConnection, type IRockModPlayer } from "rock-mod";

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
