import { RockMod as Server, type IRockModWorldMap as ServerMap } from "rock-mod";
import { RockMod as Client, type IRockModWorldMap as ClientMap } from "rock-mod/client";
import type { IRockModWorldMap } from "rock-mod/shared";

const server = Server.instance;
const client = Client.instance;
const serverMap: ServerMap | null = server.world.map;
const clientMap: ClientMap | null = client.world.map;
const maps: readonly (IRockModWorldMap | null)[] = [serverMap, clientMap];

for (const map of maps) {
  // @ts-expect-error a host may have no project
  map.id;
  if (!map) continue;
  const id: string | null = map.id;
  const variant: string | null = map.variant;
  const name: string = map.name;
  const contentHash: string = map.contentHash;
  void [id, variant, name, contentHash];
  // @ts-expect-error an unregistered scene has no catalog ID
  const registered: string = map.id;
  // @ts-expect-error a map need not have a variant
  const prepared: string = map.variant;
  // @ts-expect-error map identity is readonly
  map.id = "gta-v";
  // @ts-expect-error a snapshot is not a navigation manager
  map.getWaypoint();
}

// @ts-expect-error scripts cannot replace the current project
server.world.map = null;
// @ts-expect-error scripts cannot replace the current project
client.world.map = null;
// @ts-expect-error the client cannot change the server's clock
client.world.setTimeHour(1);
server.world.setTimeHour(1);
