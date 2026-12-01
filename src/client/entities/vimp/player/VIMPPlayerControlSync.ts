import type { Player as VimpClientPlayer, StreamSyncedMetaChangePayload } from "@vimp-mp/types/client";

const META_KEYS = {
  frozen: "rockMod:frozen",
  collisionDisabled: "rockMod:collisionDisabled",
  noPlayerCollision: "rockMod:noPlayerCollision",
} as const;

const CONTROL_META_KEYS = new Set<string>(Object.values(META_KEYS));

// Pairs farther apart than this cannot touch within a frame, so their contacts are left alone.
const PLAYER_COLLISION_RANGE = 50;

/** Freeze and collision set on the local ped by client scripts; a lifted server policy falls back to it. */
export const localClientControl = { frozen: false, collisionDisabled: false, keepPhysics: false };

interface IControlState {
  frozen: boolean;
  collisionDisabled: boolean;
  keepPhysics: boolean;
  noPlayerCollision: boolean;
}

/**
 * Applies the server's player freeze and collision policy (`rockMod:*` player meta) with natives.
 * The local ped is re-asserted every frame, so revives, model swaps and client scripts cannot undo it.
 */
export class VIMPPlayerControlSync {
  private readonly _states = new Map<number, IControlState>();

  private _frozenHandle = 0;

  private _collisionHandle = 0;

  public register(): void {
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Player || !CONTROL_META_KEYS.has(payload.key)) return;
      this._applyMeta(payload.entityId, payload.key, payload.newValue);
    });
    vimp.on("playerStreamOut", (player: VimpClientPlayer): void => this._forgetRemote(player));
    vimp.on("playerDisconnected", (player: VimpClientPlayer): void => this._forgetRemote(player));
    vimp.on("connectionStateChanged", (): void => this._seedFromRuntime());
    vimp.on("render", (): void => this._onRender());
    this._seedFromRuntime();
  }

  private _seedFromRuntime(): void {
    try {
      this._states.clear();
      const local = vimp.players.local;
      const players = local ? [local, ...vimp.players.all] : vimp.players.all;
      for (const player of players) {
        for (const key of CONTROL_META_KEYS) this._applyMeta(player.id, key, player.getStreamSyncedMeta(key));
      }
    } catch (error) {
      console.warn("[VIMPPlayerControlSync] failed to read player meta:", error);
    }
  }

  private _applyMeta(playerId: number, key: string, value: unknown): void {
    const state = this._states.get(playerId) ?? {
      frozen: false,
      collisionDisabled: false,
      keepPhysics: false,
      noPlayerCollision: false,
    };
    const set = value !== undefined && value !== null;

    switch (key) {
      case META_KEYS.frozen:
        state.frozen = set;
        break;
      case META_KEYS.collisionDisabled:
        state.collisionDisabled = set;
        state.keepPhysics =
          set && typeof value === "object" && (value as { keepPhysics?: unknown }).keepPhysics === true;
        break;
      case META_KEYS.noPlayerCollision:
        state.noPlayerCollision = set;
        break;
      default:
        return;
    }

    if (state.frozen || state.collisionDisabled || state.noPlayerCollision) {
      this._states.set(playerId, state);
    } else {
      this._states.delete(playerId);
    }
  }

  // Stream-out fires no meta deletion; the snapshot arrives again on the next stream-in.
  private _forgetRemote(player: VimpClientPlayer | null | undefined): void {
    if (!player || player.isLocal) return;
    this._states.delete(player.id);
  }

  private _onRender(): void {
    if (this._states.size === 0 && this._frozenHandle === 0 && this._collisionHandle === 0) return;
    try {
      const local = vimp.players.local;
      const handle = local?.handle ?? 0;
      if (!local || handle === 0) return;
      const own = this._states.get(local.id);
      this._applyLocal(handle, own);
      this._suppressPlayerCollisions(local, handle, own?.noPlayerCollision === true);
    } catch (error) {
      console.warn("[VIMPPlayerControlSync] failed to apply player control:", error);
    }
  }

  // Restores only what this sync changed, and only on the same ped.
  private _applyLocal(handle: number, own: IControlState | undefined): void {
    const entity = vimp.natives.entity;

    if (own?.frozen) {
      entity.freezeEntityPosition(handle, true);
      this._frozenHandle = handle;
    } else if (this._frozenHandle !== 0) {
      if (this._frozenHandle === handle && !localClientControl.frozen) entity.freezeEntityPosition(handle, false);
      this._frozenHandle = 0;
    }

    if (own?.collisionDisabled) {
      entity.setEntityCollision(handle, false, own.keepPhysics);
      this._collisionHandle = handle;
    } else if (this._collisionHandle !== 0) {
      if (this._collisionHandle === handle) {
        const disabled = localClientControl.collisionDisabled;
        entity.setEntityCollision(handle, !disabled, disabled ? localClientControl.keepPhysics : true);
      }
      this._collisionHandle = 0;
    }
  }

  // Each client suppresses contacts of its own ped and vehicle, which covers every pair across clients.
  private _suppressPlayerCollisions(local: VimpClientPlayer, handle: number, localNoPlayers: boolean): void {
    const localVehicle = local.vehicle?.handle ?? 0;
    const origin = local.position;
    const remotes = localNoPlayers
      ? vimp.players.all
      : Array.from(this._states.keys(), (id): VimpClientPlayer | null =>
          id === local.id ? null : vimp.players.getById(id),
        );

    for (const remote of remotes) {
      if (!remote || remote.isLocal || !remote.isStreamed || remote.handle === 0) continue;
      const state = this._states.get(remote.id);
      if (!localNoPlayers && !state?.noPlayerCollision && !state?.collisionDisabled) continue;
      const { x, y, z } = remote.position;
      const distanceSq = (x - origin.x) ** 2 + (y - origin.y) ** 2 + (z - origin.z) ** 2;
      if (distanceSq > PLAYER_COLLISION_RANGE ** 2) continue;

      this._ignorePair(handle, remote.handle);
      if (localVehicle !== 0) this._ignorePair(localVehicle, remote.handle);
      const remoteVehicle = remote.vehicle?.handle ?? 0;
      if (remoteVehicle !== 0) this._ignorePair(handle, remoteVehicle);
    }
  }

  private _ignorePair(first: number, second: number): void {
    const entity = vimp.natives.entity;
    entity.setEntityNoCollisionEntity(first, second, true);
    entity.setEntityNoCollisionEntity(second, first, true);
  }
}
