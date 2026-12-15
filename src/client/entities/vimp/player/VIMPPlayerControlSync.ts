import type { Player as VimpClientPlayer, StreamSyncedMetaChangePayload } from "@vimp-mp/types/client";
import { PLAYER_CONTROL_META } from "@shared/internal/playerControlMeta";
import {
  PlayerControlSync,
  type IPlayerControlPlatform,
  type IPlayerControlView,
} from "../../common/player/PlayerControlSync";

// Freeze and collision are VIMP player properties; only the client-held protection still comes as meta.
const CONTROL_META_KEYS = new Set<string>([PLAYER_CONTROL_META.invincible]);

function toView(player: VimpClientPlayer | null | undefined): IPlayerControlView | null {
  if (!player || !player.isStreamed) return null;
  const handle = player.handle;
  if (handle === 0) return null;
  const vehicle = player.vehicle?.handle ?? 0;
  const drives = vehicle !== 0 && vimp.natives.vehicle.getPedInVehicleSeat(vehicle, -1, false) === handle;
  const { x, y, z } = player.position;
  return { id: player.id, handle, x, y, z, drivenVehicle: drives ? vehicle : 0 };
}

const platform: IPlayerControlPlatform = {
  local: () => toView(vimp.players.local),
  remote: (id) => {
    const player = vimp.players.getById(id);
    return player && !player.isLocal ? toView(player) : null;
  },
  *streamedRemotes() {
    for (const player of vimp.players.all) {
      if (player.isLocal) continue;
      const view = toView(player);
      if (view) yield view;
    }
  },
  freeze: (handle, frozen) => vimp.natives.entity.freezeEntityPosition(handle, frozen),
  setCollision: (handle, collision, keepPhysics) =>
    vimp.natives.entity.setEntityCollision(handle, collision, keepPhysics),
  noCollision: (first, second) => vimp.natives.entity.setEntityNoCollisionEntity(first, second, true),
  setInvincible: (handle, invincible) => vimp.natives.entity.setEntityInvincible(handle, invincible, false),
};

/** Feeds the VIMP stream-synced protection meta into the shared player control sync. */
export class VIMPPlayerControlSync {
  private readonly _sync = new PlayerControlSync(platform);

  public register(): void {
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Player || !CONTROL_META_KEYS.has(payload.key)) return;
      this._sync.applyMeta(payload.entityId, payload.key, payload.newValue);
    });
    vimp.on("playerStreamOut", (player: VimpClientPlayer): void => this._forgetRemote(player));
    vimp.on("playerDisconnected", (player: VimpClientPlayer): void => this._forgetRemote(player));
    vimp.on("connectionStateChanged", (): void => this._seedFromRuntime());
    vimp.on("render", (): void => {
      try {
        this._sync.onFrame();
      } catch (error) {
        console.warn("[PlayerControlSync] failed to apply player control:", error);
      }
    });
    this._seedFromRuntime();
  }

  private _seedFromRuntime(): void {
    try {
      this._sync.clear();
      const local = vimp.players.local;
      const players = local ? [local, ...vimp.players.all] : vimp.players.all;
      for (const player of players) {
        for (const key of CONTROL_META_KEYS) this._sync.applyMeta(player.id, key, player.getStreamSyncedMeta(key));
      }
    } catch (error) {
      console.warn("[PlayerControlSync] failed to read player meta:", error);
    }
  }

  // Stream-out fires no meta deletion; the snapshot arrives again on the next stream-in.
  private _forgetRemote(player: VimpClientPlayer | null | undefined): void {
    if (!player || player.isLocal) return;
    this._sync.forget(player.id);
  }
}
