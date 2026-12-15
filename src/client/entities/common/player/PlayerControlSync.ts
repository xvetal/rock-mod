import { PLAYER_CONTROL_META } from "@shared/internal/playerControlMeta";

/** A player as the sync sees it in one frame. */
export interface IPlayerControlView {
  readonly id: number;
  /** Ped handle, never 0. */
  readonly handle: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Vehicle the player drives, 0 on foot or as a passenger. */
  readonly drivenVehicle: number;
}

/** Platform side of the sync: player lookup and the raw natives. */
export interface IPlayerControlPlatform {
  local(): IPlayerControlView | null;
  /** A streamed remote player with a ped, otherwise `null`. */
  remote(id: number): IPlayerControlView | null;
  streamedRemotes(): Iterable<IPlayerControlView>;
  freeze(handle: number, frozen: boolean): void;
  setCollision(handle: number, collision: boolean, keepPhysics: boolean): void;
  /** SET_ENTITY_NO_COLLISION_ENTITY for this frame, one direction. */
  noCollision(first: number, second: number): void;
  setInvincible(handle: number, invincible: boolean): void;
}

/** Freeze, collision and protection set on the local ped by client scripts; a lifted server policy falls back to it. */
export const localClientControl = { frozen: false, collisionDisabled: false, keepPhysics: false, invincible: false };

interface IControlState {
  frozen: boolean;
  collisionDisabled: boolean;
  keepPhysics: boolean;
  noPlayerCollision: boolean;
  invincible: boolean;
}

// Pairs farther apart than this cannot touch within a frame, so their contacts are left alone.
const PLAYER_COLLISION_RANGE_SQ = 50 * 50;

/**
 * Applies the server's player freeze, collision and damage protection policy (`PLAYER_CONTROL_META`).
 * The local ped is re-asserted every frame, so revives, model swaps and client scripts cannot undo it.
 */
export class PlayerControlSync {
  private readonly _states = new Map<number, IControlState>();

  private _frozenHandle = 0;

  private _collisionHandle = 0;

  private _invincibleHandle = 0;

  public constructor(private readonly _platform: IPlayerControlPlatform) {}

  public applyMeta(playerId: number, key: string, value: unknown): void {
    const state = this._states.get(playerId) ?? {
      frozen: false,
      collisionDisabled: false,
      keepPhysics: false,
      noPlayerCollision: false,
      invincible: false,
    };
    const set = value !== undefined && value !== null;

    switch (key) {
      case PLAYER_CONTROL_META.frozen:
        state.frozen = set;
        break;
      case PLAYER_CONTROL_META.collisionDisabled:
        state.collisionDisabled = set;
        state.keepPhysics =
          set && typeof value === "object" && (value as { keepPhysics?: unknown }).keepPhysics === true;
        break;
      case PLAYER_CONTROL_META.noPlayerCollision:
        state.noPlayerCollision = set;
        break;
      case PLAYER_CONTROL_META.invincible:
        state.invincible = set;
        break;
      default:
        return;
    }

    if (state.frozen || state.collisionDisabled || state.noPlayerCollision || state.invincible) {
      this._states.set(playerId, state);
    } else {
      this._states.delete(playerId);
    }
  }

  /** Drops a remote player's state; it comes back with the next stream-in snapshot. */
  public forget(playerId: number): void {
    this._states.delete(playerId);
  }

  public clear(): void {
    this._states.clear();
  }

  public onFrame(): void {
    if (
      this._states.size === 0 &&
      this._frozenHandle === 0 &&
      this._collisionHandle === 0 &&
      this._invincibleHandle === 0
    ) {
      return;
    }
    const local = this._platform.local();
    if (!local) return;
    const own = this._states.get(local.id);
    this._applyLocal(local.handle, own);
    this._suppressPlayerCollisions(local, own?.noPlayerCollision === true);
  }

  // Restores only what this sync changed, and only on the same ped.
  private _applyLocal(handle: number, own: IControlState | undefined): void {
    const platform = this._platform;

    if (own?.frozen) {
      platform.freeze(handle, true);
      this._frozenHandle = handle;
    } else if (this._frozenHandle !== 0) {
      if (this._frozenHandle === handle && !localClientControl.frozen) platform.freeze(handle, false);
      this._frozenHandle = 0;
    }

    if (own?.collisionDisabled) {
      platform.setCollision(handle, false, own.keepPhysics);
      this._collisionHandle = handle;
    } else if (this._collisionHandle !== 0) {
      if (this._collisionHandle === handle) {
        const disabled = localClientControl.collisionDisabled;
        platform.setCollision(handle, !disabled, disabled ? localClientControl.keepPhysics : true);
      }
      this._collisionHandle = 0;
    }

    if (own?.invincible) {
      platform.setInvincible(handle, true);
      this._invincibleHandle = handle;
    } else if (this._invincibleHandle !== 0) {
      if (this._invincibleHandle === handle && !localClientControl.invincible) platform.setInvincible(handle, false);
      this._invincibleHandle = 0;
    }
  }

  // Each client suppresses contacts of its own ped and driven vehicle, which covers every pair across clients.
  private _suppressPlayerCollisions(local: IPlayerControlView, localNoPlayers: boolean): void {
    if (localNoPlayers) {
      for (const remote of this._platform.streamedRemotes()) {
        if (remote.id !== local.id) this._suppressPair(local, remote);
      }
      return;
    }

    for (const [id, state] of this._states) {
      if (id === local.id || (!state.noPlayerCollision && !state.collisionDisabled)) continue;
      const remote = this._platform.remote(id);
      if (remote) this._suppressPair(local, remote);
    }
  }

  // A passenger's flag leaves the vehicle alone: only the driver's flag covers it.
  private _suppressPair(local: IPlayerControlView, remote: IPlayerControlView): void {
    const distanceSq = (remote.x - local.x) ** 2 + (remote.y - local.y) ** 2 + (remote.z - local.z) ** 2;
    if (distanceSq > PLAYER_COLLISION_RANGE_SQ) return;

    this._ignorePair(local.handle, remote.handle);
    if (local.drivenVehicle !== 0) this._ignorePair(local.drivenVehicle, remote.handle);
    if (remote.drivenVehicle !== 0) this._ignorePair(local.handle, remote.drivenVehicle);
    if (local.drivenVehicle !== 0 && remote.drivenVehicle !== 0) {
      this._ignorePair(local.drivenVehicle, remote.drivenVehicle);
    }
  }

  private _ignorePair(first: number, second: number): void {
    this._platform.noCollision(first, second);
    this._platform.noCollision(second, first);
  }
}
