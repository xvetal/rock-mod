import { RockMod as Server } from "rock-mod";
import { RockMod as Client, type IRockModPlayer } from "rock-mod/client";

const server = Server.instance;
const client = Client.instance;
const counts: number[] = [
  server.players.count,
  server.objects.count,
  server.vehicles.count,
  server.peds.count,
  server.blips.count,
  server.markers.count,
  server.colshapes.count,
  client.players.count,
  client.objects.count,
  client.vehicles.count,
  client.peds.count,
  client.cameras.count,
];
const player: IRockModPlayer = client.players.getLocalPlayer();
const connected: boolean = player.isConnected;
// @ts-expect-error collection membership is read-only
server.players.count = 0;
// @ts-expect-error collection membership is read-only
client.cameras.count = 0;
// @ts-expect-error the connection state is read-only
player.isConnected = false;
