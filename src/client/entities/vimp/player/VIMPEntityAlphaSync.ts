import type {
  Player as VimpClientPlayer,
  StreamSyncedMetaChangePayload,
  Vehicle as VimpClientVehicle,
} from "@vimp-mp/types/client";
import { ENTITY_ALPHA_META, toEntityAlpha } from "@shared/internal/entityPresentationMeta";

type AlphaEntityKind = "player" | "vehicle";

/**
 * Applies the server alpha of players and vehicles (`ENTITY_ALPHA_META`) until VIMP syncs it itself.
 * Re-asserted each frame while set: handles arrive after stream-in and the game resets alpha on respawn.
 */
export class VIMPEntityAlphaSync {
  private readonly _alpha = new Map<string, { kind: AlphaEntityKind; id: number; alpha: number }>();

  public register(): void {
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.key !== ENTITY_ALPHA_META) return;
      const kind = this._kindOf(payload.entityType);
      if (kind) this._set(kind, payload.entityId, payload.newValue);
    });
    // Stream-out sends no meta deletion; the snapshot on the next stream-in sets the entry again.
    vimp.on("playerStreamOut", (player: VimpClientPlayer | null): void => {
      if (player && !player.isLocal) this._alpha.delete(`player:${player.id}`);
    });
    vimp.on("playerDisconnected", (player: VimpClientPlayer | null): void => {
      if (player) this._alpha.delete(`player:${player.id}`);
    });
    // Destroy sends no stream-out, and the server reuses vehicle ids: drop the entry on both.
    const dropVehicle = (vehicle: VimpClientVehicle | null): void => {
      if (vehicle?.remoteId !== null && vehicle?.remoteId !== undefined)
        this._alpha.delete(`vehicle:${vehicle.remoteId}`);
    };
    vimp.on("vehicleStreamOut", dropVehicle);
    vimp.on("vehicleDestroyed", dropVehicle);
    vimp.on("connectionStateChanged", (): void => this._alpha.clear());
    vimp.on("render", (): void => {
      if (this._alpha.size === 0) return;
      try {
        this._applyAll();
      } catch (error) {
        console.warn("[EntityAlphaSync] failed to apply alpha:", error);
      }
    });
  }

  private _kindOf(type: number): AlphaEntityKind | null {
    if (type === vimp.entities.ENTITY_TYPE.Player) return "player";
    if (type === vimp.entities.ENTITY_TYPE.Vehicle) return "vehicle";
    return null;
  }

  private _set(kind: AlphaEntityKind, id: number, value: unknown): void {
    const key = `${kind}:${id}`;
    const alpha = value === undefined || value === null ? 255 : toEntityAlpha(value);
    if (alpha < 255) {
      this._alpha.set(key, { kind, id, alpha });
      return;
    }
    if (!this._alpha.delete(key)) return;
    const handle = this._handleOf(kind, id);
    if (handle !== 0) vimp.natives.entity.resetEntityAlpha(handle);
  }

  private _applyAll(): void {
    for (const entry of this._alpha.values()) {
      const handle = this._handleOf(entry.kind, entry.id);
      if (handle === 0) continue;
      if (vimp.natives.entity.getEntityAlpha(handle) !== entry.alpha) {
        vimp.natives.entity.setEntityAlpha(handle, entry.alpha, false);
      }
    }
  }

  private _handleOf(kind: AlphaEntityKind, id: number): number {
    const entity = kind === "player" ? vimp.players.getById(id) : vimp.vehicles.getByRemoteId(id);
    return entity?.handle ?? 0;
  }
}
