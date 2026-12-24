import { RockMod as Server } from "rock-mod";
import {
  RockMod as Client,
  type IRockModAppearanceState,
  type IRockModPedPortraitJob,
  type IRockModPedPortraitOptions,
  type IRockModPlayer,
  type RockModAppearanceStatus,
} from "rock-mod/client";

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
const preview = client.peds.getByID(1);
const portraitOptions: IRockModPedPortraitOptions = {
  width: 192,
  height: 224,
  yaw: -15,
  pitch: 0,
  zoom: 1,
  lightYaw: -30,
  lightPitch: 30,
  intensity: 1,
};
const job: IRockModPedPortraitJob = preview.renderPortrait(portraitOptions);
const png: Promise<`data:image/png;base64,${string}`> = job.result;
job.cancel();
preview.renderPortrait().cancel();
// @ts-expect-error no string coercion
preview.renderPortrait({ width: "192" });
// @ts-expect-error frozen job
job.result = png;
// @ts-expect-error the server does not render local portraits
server.peds.getByID(1).renderPortrait();
// @ts-expect-error collection membership is read-only
server.players.count = 0;
// @ts-expect-error collection membership is read-only
client.cameras.count = 0;
// @ts-expect-error the connection state is read-only
player.isConnected = false;

for (const actor of [player, client.peds.getByID(1)]) {
  // @ts-expect-error older hosts and other platforms may not support hair tint reset
  actor.clearHairColor();
  if (actor.clearHairColor) {
    actor.clearHairColor();
    // @ts-expect-error clearing the tint takes no palette index
    actor.clearHairColor(0);
  }
  // @ts-expect-error older hosts and other platforms may not support readiness
  actor.getAppearanceState();
  if (!actor.getAppearanceState || !actor.observeAppearance) continue;
  const initial: IRockModAppearanceState = actor.getAppearanceState();
  const stop: () => void = actor.observeAppearance((state) => {
    const revision: string = state.revision;
    const status: RockModAppearanceStatus = state.status;
    const known: "loading" | "ready" | "missing" | "error" = status;
    if (revision === initial.revision) actor.setVisible(known === "ready");
    // @ts-expect-error the native snapshot is immutable
    state.revision = "next";
  });
  stop();
  // @ts-expect-error a listener receives a snapshot, not a string
  actor.observeAppearance((status: string) => {});
}
// @ts-expect-error readiness is client-only
server.players.getByID(1).getAppearanceState();
// @ts-expect-error vehicles have no character appearance
client.vehicles.getByID(1).observeAppearance();
