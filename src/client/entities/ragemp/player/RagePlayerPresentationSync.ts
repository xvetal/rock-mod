import {
  PLAYER_ATTACH_META,
  PLAYER_CLIPSET_META,
  type IPlayerAttachMeta,
  readPlayerAttach,
  readPlayerClipset,
} from "@shared/internal/entityPresentationMeta";

const SET_PED_STRAFE_CLIPSET = "0x29A28F3F8CF6D854";
const RESET_PED_STRAFE_CLIPSET = "0x20510814175EA477";
const GET_PED_BONE_INDEX = "0x3F428D08BE5AAE31";
const IS_ENTITY_ATTACHED_TO_ENTITY = "0xEFBE71898A993728";

const CLIPSET_BLEND = 0.25;
const CLIPSET_LOAD_TIMEOUT_MS = 10000;
const TICK_INTERVAL_MS = 250;

interface IClipsetState {
  move: string | null;
  strafe: string | null;
  /** Clip sets still loading, with the time the wait gives up. */
  loadingUntil: number;
  appliedHandle: number;
}

function isPlayer(entity: EntityMp | null | undefined): entity is PlayerMp {
  return !!entity && (entity.type as string) === "player";
}

function streamedHandle(player: PlayerMp | null | undefined): number {
  if (!player || !mp.players.exists(player)) return 0;
  return Number(player.handle) || 0;
}

/**
 * Applies what RAGE does not sync for players on the server: movement and strafe clip sets, and a player hung
 * on another player's bone. Every client streaming the player applies both, also after stream-in.
 */
export class RagePlayerPresentationSync {
  /** Remote id → synced clip sets; kept while out of stream, applied again on stream-in. */
  private readonly _clipsets = new Map<number, IClipsetState>();

  /** Child remote id → link; attached each tick while both peds are in stream. */
  private readonly _links = new Map<number, IPlayerAttachMeta>();

  private _lastTickAt = 0;

  public register(): void {
    mp.events.addDataHandler(PLAYER_CLIPSET_META, (entity: EntityMp, value: unknown) => {
      if (isPlayer(entity)) this._setClipsets(entity.remoteId, value);
    });
    mp.events.addDataHandler(PLAYER_ATTACH_META, (entity: EntityMp, value: unknown) => {
      if (isPlayer(entity)) this._setLink(entity.remoteId, value);
    });
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (!isPlayer(entity)) return;
      this._seed(entity);
    });
    mp.events.add("playerSpawn", (player: PlayerMp) => {
      // A respawn may give the ped back its default clip set.
      const state = player ? this._clipsets.get(player.remoteId) : undefined;
      if (state) state.appliedHandle = 0;
    });
    mp.events.add("playerQuit", (player: PlayerMp) => {
      if (!player) return;
      this._clipsets.delete(player.remoteId);
      this._links.delete(player.remoteId);
    });
    mp.events.add("render", () => {
      const now = Date.now();
      if (now - this._lastTickAt < TICK_INTERVAL_MS) return;
      this._lastTickAt = now;
      try {
        this._tick(now);
      } catch (error) {
        console.warn("[PlayerPresentationSync] failed to apply:", error);
      }
    });

    if (mp.players.local) this._seed(mp.players.local);
    for (const player of mp.players.streamed) this._seed(player);
  }

  private _seed(player: PlayerMp): void {
    this._setClipsets(player.remoteId, player.getVariable(PLAYER_CLIPSET_META));
    this._setLink(player.remoteId, player.getVariable(PLAYER_ATTACH_META));
    const state = this._clipsets.get(player.remoteId);
    if (state) state.appliedHandle = 0;
  }

  private _setClipsets(remoteId: number, value: unknown): void {
    const { move, strafe } = readPlayerClipset(value);
    const previous = this._clipsets.get(remoteId);
    const player = mp.players.atRemoteId(remoteId);
    const handle = streamedHandle(player);
    // A dropped clip set goes back to the game only where this sync set it.
    if (player && handle !== 0 && previous) {
      if (previous.move !== null && move === null) player.resetMovementClipset(CLIPSET_BLEND);
      if (previous.strafe !== null && strafe === null) mp.game.invoke(RESET_PED_STRAFE_CLIPSET, handle);
    }
    if (move === null && strafe === null) {
      this._clipsets.delete(remoteId);
      return;
    }
    this._clipsets.set(remoteId, {
      move,
      strafe,
      loadingUntil: Date.now() + CLIPSET_LOAD_TIMEOUT_MS,
      appliedHandle: 0,
    });
  }

  private _setLink(childId: number, value: unknown): void {
    const link = readPlayerAttach(value);
    if (link) {
      this._links.set(childId, link);
      return;
    }
    if (!this._links.delete(childId)) return;
    const handle = streamedHandle(mp.players.atRemoteId(childId));
    if (handle !== 0) mp.game.entity.detach(handle, true, true);
  }

  private _tick(now: number): void {
    this._clipsets.forEach((state, remoteId) => this._applyClipsets(remoteId, state, now));
    this._links.forEach((link, childId) => this._applyLink(childId, link));
  }

  // Clip sets stream asynchronously: the state is applied once the game has them.
  private _applyClipsets(remoteId: number, state: IClipsetState, now: number): void {
    const player = mp.players.atRemoteId(remoteId);
    const handle = streamedHandle(player);
    if (!player || handle === 0 || state.appliedHandle === handle) return;
    const names = [state.move, state.strafe].filter((name): name is string => name !== null);
    const missing = names.filter((name) => !mp.game.streaming.hasClipSetLoaded(name));
    if (missing.length > 0) {
      if (now > state.loadingUntil) {
        console.warn(`[PlayerPresentationSync] clip set ${missing.join(", ")} did not load for player ${remoteId}`);
        state.appliedHandle = handle;
        return;
      }
      for (const name of missing) mp.game.streaming.requestClipSet(name);
      return;
    }
    if (state.move !== null) player.setMovementClipset(state.move, CLIPSET_BLEND);
    if (state.strafe !== null) mp.game.invoke(SET_PED_STRAFE_CLIPSET, handle, state.strafe);
    state.appliedHandle = handle;
  }

  private _applyLink(childId: number, link: IPlayerAttachMeta): void {
    const child = streamedHandle(mp.players.atRemoteId(childId));
    const parent = streamedHandle(mp.players.atRemoteId(link.parent));
    if (child === 0 || parent === 0) return;
    if (mp.game.invoke(IS_ENTITY_ATTACHED_TO_ENTITY, child, parent)) return;
    const boneIndex = Number(mp.game.invoke(GET_PED_BONE_INDEX, parent, link.bone)) || 0;
    const [ox, oy, oz] = link.offset;
    const [rx, ry, rz] = link.rotation;
    mp.game.entity.attachToEntity(
      child,
      parent,
      boneIndex,
      ox,
      oy,
      oz,
      rx,
      ry,
      rz,
      false,
      false,
      link.collision,
      true,
      2,
      link.fixedRotation,
    );
  }
}
