import { PLAYER_CONTROL_META_KEYS } from "@shared/internal/playerControlMeta";
import {
  PlayerControlSync,
  type IPlayerControlPlatform,
  type IPlayerControlView,
} from "../../common/player/PlayerControlSync";

// Raw natives, as in RageEntity: the RAGE wrappers do not toggle every entity reliably.
const FREEZE_ENTITY_POSITION = "0x428CA6DBD1094446";
const SET_ENTITY_COLLISION = "0x1A9205C1B9EE827F";
const SET_ENTITY_NO_COLLISION_ENTITY = "0xA53ED5520C07654A";
const GET_PED_IN_VEHICLE_SEAT = "0xBB40DD2270B65366";
const SET_ENTITY_INVINCIBLE = "0x3882114BDE571AD4";

function isPlayer(entity: EntityMp | null | undefined): entity is PlayerMp {
  return !!entity && (entity.type as string) === "player";
}

function toView(player: PlayerMp | null | undefined): IPlayerControlView | null {
  if (!player || !mp.players.exists(player)) return null;
  const handle = Number(player.handle) || 0;
  if (handle === 0) return null;
  const vehicle = Number(player.vehicle?.handle) || 0;
  const drives = vehicle !== 0 && Number(mp.game.invoke(GET_PED_IN_VEHICLE_SEAT, vehicle, -1, false)) === handle;
  const { x, y, z } = player.position;
  return { id: player.remoteId, handle, x, y, z, drivenVehicle: drives ? vehicle : 0 };
}

const platform: IPlayerControlPlatform = {
  local: () => toView(mp.players.local),
  remote: (id) => {
    const player = mp.players.atRemoteId(id);
    return player && player !== mp.players.local ? toView(player) : null;
  },
  *streamedRemotes() {
    for (const player of mp.players.streamed) {
      if (player === mp.players.local) continue;
      const view = toView(player);
      if (view) yield view;
    }
  },
  freeze: (handle, frozen) => mp.game.invoke(FREEZE_ENTITY_POSITION, handle, frozen),
  setCollision: (handle, collision, keepPhysics) =>
    mp.game.invoke(SET_ENTITY_COLLISION, handle, collision, keepPhysics),
  noCollision: (first, second) => mp.game.invoke(SET_ENTITY_NO_COLLISION_ENTITY, first, second, true),
  setInvincible: (handle, invincible) => mp.game.invoke(SET_ENTITY_INVINCIBLE, handle, invincible),
};

/** Feeds RAGE player variables into the shared player control sync. */
export class RagePlayerControlSync {
  private readonly _sync = new PlayerControlSync(platform);

  public register(): void {
    for (const key of PLAYER_CONTROL_META_KEYS) {
      mp.events.addDataHandler(key, (entity: EntityMp, value: unknown) => {
        if (isPlayer(entity)) this._sync.applyMeta(entity.remoteId, key, value);
      });
    }
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (isPlayer(entity)) this._seed(entity);
    });
    mp.events.add("entityStreamOut", (entity: EntityMp) => {
      if (isPlayer(entity) && entity !== mp.players.local) this._sync.forget(entity.remoteId);
    });
    mp.events.add("playerQuit", (player: PlayerMp) => {
      if (player && player !== mp.players.local) this._sync.forget(player.remoteId);
    });
    mp.events.add("render", () => {
      try {
        this._sync.onFrame();
      } catch (error) {
        console.warn("[PlayerControlSync] failed to apply player control:", error);
      }
    });

    if (mp.players.local) this._seed(mp.players.local);
    for (const player of mp.players.streamed) this._seed(player);
  }

  private _seed(player: PlayerMp): void {
    for (const key of PLAYER_CONTROL_META_KEYS) this._sync.applyMeta(player.remoteId, key, player.getVariable(key));
  }
}
