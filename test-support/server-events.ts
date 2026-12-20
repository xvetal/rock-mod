import { RockMod, type IRockModPlayerConnection, type IRockModPlayer } from "rock-mod";

const events = RockMod.instance.net.events;
const check = async (connection: IRockModPlayerConnection) => {
  if (!connection.name) return connection.reject("Name required");
  await Promise.resolve();
  connection.setPosition({ x: 12, y: 6, z: 40 });
};
events.onInternal({ "rm::playerConnecting": check });
events.offInternal("rm::playerConnecting", check);
events.onInternal({
  "rm::playerConnecting": (connection) => {
    // @ts-expect-error the peer address is read-only
    connection.ip = "127.0.0.1";
    // @ts-expect-error a pending connection has no player ID
    connection.id;
    // @ts-expect-error a handler cannot override other admission checks
    connection.accept();
  },
});

declare const player: IRockModPlayer;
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
