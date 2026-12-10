import { BaseObjectType } from "@shared/entities";
import { Vector3D } from "@shared/common/utils";
import {
  ATTACHMENTS_META_KEY,
  type IAttachmentData,
  readAttachmentsPayload,
  sameAttachment,
} from "@shared/sync/attachments";
import { type IBaseObject, type IObject, type IObjectsManager, type IPlayer, type IPlayersManager } from "../entities";
import { type INetManager } from "../net/common/INetManager";
import { ClientInternalEventName } from "../net/common/events/types";
import { type IStreamingManager } from "../game/common/streaming/IStreamingManager";

/** Frames an object keeps trying to attach before giving up, e.g. when the bone does not exist. */
const ATTACH_MAX_ATTEMPTS = 300;

/** Frames between checks that attached objects still follow their player (dimension, ped re-creation). */
const CHECK_INTERVAL_FRAMES = 30;

/** Delay before an item whose model is still loading is tried again. */
const MODEL_LOAD_POLL_MS = 250;

/** How long a model may load before the wait counts as a failure. */
const MODEL_LOAD_TIMEOUT_MS = 10000;

/** Retry delays after a failure: doubled on each failure in a row up to the maximum. */
const RETRY_MIN_MS = 2000;

const RETRY_MAX_MS = 30000;

interface IAttachedObject {
  readonly data: IAttachmentData;
  readonly object: IObject;
  readonly parentHandle: number;
  readonly dimension: number;
  retryDelay: number;
  attempts: number;
}

/** An item without an object yet: waiting for its model or for a retry after a failure. */
interface IAttachmentRetry {
  readonly data: IAttachmentData;
  readonly at: number;
  readonly delay: number;
  readonly loadingSince: number | null;
}

interface IPlayerObjects {
  player: IPlayer;
  readonly objects: Map<string, IAttachedObject>;
  readonly retries: Map<string, IAttachmentRetry>;
}

/** GTA model name hash (Jenkins one-at-a-time over the lower-cased name), unsigned. */
function modelHash(model: string): number {
  const text = model.toLowerCase();
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash + text.charCodeAt(index)) >>> 0;
    hash = (hash + (hash << 10)) >>> 0;
    hash = (hash ^ (hash >>> 6)) >>> 0;
  }
  hash = (hash + (hash << 3)) >>> 0;
  hash = (hash ^ (hash >>> 11)) >>> 0;
  return (hash + (hash << 15)) >>> 0;
}

/** Shows the attachments fallback: one client-created object per item, attached to the player's bone. */
export class AttachmentsApplier {
  private readonly _players = new Map<number, IPlayerObjects>();

  private readonly _pending = new Map<IAttachedObject, IPlayerObjects>();

  private readonly _warned = new Set<string>();

  private _frame = 0;

  public constructor(
    private readonly _net: INetManager,
    private readonly _playersManager: IPlayersManager,
    private readonly _objects: IObjectsManager,
    private readonly _streaming: IStreamingManager,
  ) {}

  public register(): void {
    this._net.dataHandler.addDataHandler(ATTACHMENTS_META_KEY, (entity, value) => {
      const player = this._asPlayer(entity);
      if (player) this._sync(player, value);
    });
    this._net.events.onInternal({
      [ClientInternalEventName.EntityStreamIn]: (entity: IBaseObject): void => {
        const player = this._asPlayer(entity);
        if (player) this._sync(player, player.getVariable(ATTACHMENTS_META_KEY));
      },
      [ClientInternalEventName.EntityStreamOut]: (entity: IBaseObject): void => {
        const player = this._asPlayer(entity);
        if (player) this._clear(player.id);
      },
      [ClientInternalEventName.PlayerDisconnected]: (player: IPlayer): void => {
        this._clear(player.id);
      },
      [ClientInternalEventName.PlayerReady]: (localPlayer: IPlayer): void => {
        this._sync(localPlayer, localPlayer.getVariable(ATTACHMENTS_META_KEY));
      },
      [ClientInternalEventName.Render]: (): void => {
        this._onRender();
      },
    });
    for (const player of this._playersManager.iterator.all()) {
      this._sync(player, player.getVariable(ATTACHMENTS_META_KEY));
    }
  }

  /** The object shown for the player's item `key`, while it exists. */
  public getObject(player: IPlayer, key: string): IObject | null {
    const attached = this._players.get(player.id)?.objects.get(key);
    return attached && attached.object.isExists ? attached.object : null;
  }

  private _asPlayer(entity: IBaseObject): IPlayer | null {
    return entity.type === BaseObjectType.Player ? (entity as IPlayer) : null;
  }

  private _sync(player: IPlayer, value: unknown): void {
    const read = readAttachmentsPayload(value);
    if (!read.ok) {
      this._warnOnce(`payload:${read.reason}`, `attachments of player ${player.id} ignored: ${read.reason}`);
      return;
    }
    if (!player.isExists || !player.handle || read.items.length === 0) {
      this._clear(player.id);
      return;
    }

    let entry = this._players.get(player.id);
    if (!entry) {
      entry = { player, objects: new Map(), retries: new Map() };
      this._players.set(player.id, entry);
    }
    entry.player = player;

    const wanted = new Map(read.items.map((item) => [item.key, item]));
    for (const [key, attached] of entry.objects) {
      const next = wanted.get(key);
      if (next && sameAttachment(next, attached.data)) continue;
      this._destroy(attached);
      entry.objects.delete(key);
    }
    for (const [key, retry] of entry.retries) {
      const next = wanted.get(key);
      if (!next || !sameAttachment(next, retry.data)) entry.retries.delete(key);
    }
    for (const item of read.items) {
      if (entry.objects.has(item.key) || entry.retries.has(item.key)) continue;
      this._create(entry, item, 0, null);
    }
  }

  /** Creates the item's object; any failure leaves no object behind and schedules a retry instead. */
  private _create(entry: IPlayerObjects, data: IAttachmentData, retryDelay: number, loadingSince: number | null): void {
    entry.retries.delete(data.key);
    try {
      this._createObject(entry, data, retryDelay, loadingSince);
    } catch (error) {
      this._scheduleRetry(entry, data, retryDelay, "create", `creation failed: ${String(error)}`);
    }
  }

  private _createObject(
    entry: IPlayerObjects,
    data: IAttachmentData,
    retryDelay: number,
    loadingSince: number | null,
  ): void {
    const model = this._resolveModel(data);
    if (model === null) {
      this._scheduleRetry(entry, data, retryDelay, "model", `model ${data.model} is not in the game`);
      return;
    }
    const hash = modelHash(model);
    if (!this._streaming.hasModelLoaded(hash)) {
      this._streaming.requestModel(hash);
      const since = loadingSince === null ? Date.now() : loadingSince;
      if (Date.now() - since < MODEL_LOAD_TIMEOUT_MS) {
        entry.retries.set(data.key, {
          data,
          at: Date.now() + MODEL_LOAD_POLL_MS,
          delay: retryDelay,
          loadingSince: since,
        });
        return;
      }
      this._scheduleRetry(
        entry,
        data,
        retryDelay,
        "load",
        `model ${model} did not load in ${MODEL_LOAD_TIMEOUT_MS} ms`,
      );
      return;
    }
    const player = entry.player;
    let object: IObject;
    try {
      object = this._objects.create({
        model,
        position: player.position,
        rotation: new Vector3D(data.rotation.x, data.rotation.y, data.rotation.z),
        dimension: player.dimension,
        alpha: 255,
      });
    } catch (error) {
      this._scheduleRetry(entry, data, retryDelay, "create", `model ${model} could not be created: ${String(error)}`);
      return;
    }
    const attached: IAttachedObject = {
      data,
      object,
      parentHandle: player.handle,
      dimension: player.dimension,
      retryDelay,
      attempts: 0,
    };
    entry.objects.set(data.key, attached);
    this._pending.set(attached, entry);
    this._tryAttach(attached, entry);
  }

  private _resolveModel(data: IAttachmentData): string | null {
    if (this._streaming.isModelInCdimage(data.model)) return data.model;
    if (data.fallbackModel !== undefined && this._streaming.isModelInCdimage(data.fallbackModel)) {
      return data.fallbackModel;
    }
    return null;
  }

  /** Tries the item again later, each failure in a row doubling the delay; logged once per model and failure kind. */
  private _scheduleRetry(
    entry: IPlayerObjects,
    data: IAttachmentData,
    previousDelay: number,
    kind: string,
    reason: string,
  ): void {
    const delay = previousDelay <= 0 ? RETRY_MIN_MS : Math.min(previousDelay * 2, RETRY_MAX_MS);
    entry.retries.set(data.key, { data, at: Date.now() + delay, delay, loadingSince: null });
    this._warnOnce(
      `${kind}:${data.model}`,
      `attachment ${data.key} of player ${entry.player.id}: ${reason}; retrying every ${RETRY_MIN_MS}-${RETRY_MAX_MS} ms`,
    );
  }

  private _tryAttach(attached: IAttachedObject, entry: IPlayerObjects): void {
    try {
      this._attachStep(attached, entry);
    } catch (error) {
      this._giveUp(attached, entry, "attach", `attach failed: ${String(error)}`);
    }
  }

  private _attachStep(attached: IAttachedObject, entry: IPlayerObjects): void {
    const { object, data } = attached;
    if (!object.isExists || !entry.player.isExists) {
      this._pending.delete(attached);
      return;
    }
    attached.attempts += 1;
    if (attached.attempts > ATTACH_MAX_ATTEMPTS) {
      this._giveUp(attached, entry, "bone", `did not attach to bone ${data.bone} in ${ATTACH_MAX_ATTEMPTS} frames`);
      return;
    }
    object.attachTo(
      attached.parentHandle,
      entry.player.getBoneIndex(data.bone),
      data.offset.x,
      data.offset.y,
      data.offset.z,
      data.rotation.x,
      data.rotation.y,
      data.rotation.z,
      false,
      false,
      false,
      2,
      true,
    );
    if (!object.isAttachedTo(attached.parentHandle)) return;
    this._pending.delete(attached);
    attached.retryDelay = 0;
  }

  /** Drops an object that would not attach, so it does not hang in the world, and retries the item later. */
  private _giveUp(attached: IAttachedObject, entry: IPlayerObjects, kind: string, reason: string): void {
    this._destroy(attached);
    if (entry.objects.get(attached.data.key) === attached) entry.objects.delete(attached.data.key);
    this._scheduleRetry(entry, attached.data, attached.retryDelay, kind, reason);
  }

  private _onRender(): void {
    if (this._pending.size > 0) {
      for (const [attached, entry] of [...this._pending]) this._tryAttach(attached, entry);
    }
    this._frame += 1;
    if (this._frame < CHECK_INTERVAL_FRAMES) return;
    this._frame = 0;
    if (this._players.size > 0) this._check();
  }

  /**
   * The game drops an attached object with its parent's ped or dimension, and RAGE streams a client object out
   * by its own position; such objects are created again. An object that came loose is attached again.
   */
  private _check(): void {
    const now = Date.now();
    for (const [playerId, entry] of [...this._players]) {
      const player = entry.player;
      if (!player.isExists || !player.handle) {
        this._clear(playerId);
        continue;
      }
      for (const [key, attached] of [...entry.objects]) {
        try {
          this._checkObject(entry, key, attached);
        } catch (error) {
          this._giveUp(attached, entry, "check", `check failed: ${String(error)}`);
        }
      }
      for (const retry of [...entry.retries.values()]) {
        if (retry.at > now || entry.objects.has(retry.data.key)) continue;
        this._create(entry, retry.data, retry.delay, retry.loadingSince);
      }
    }
  }

  private _checkObject(entry: IPlayerObjects, key: string, attached: IAttachedObject): void {
    const player = entry.player;
    const { object } = attached;
    const pending = this._pending.has(attached);
    const lost =
      !object.isExists ||
      (!pending && !object.handle) ||
      attached.dimension !== player.dimension ||
      attached.parentHandle !== player.handle;
    if (lost) {
      this._destroy(attached);
      entry.objects.delete(key);
      this._create(entry, attached.data, 0, null);
      return;
    }
    if (!pending && !object.isAttachedTo(attached.parentHandle)) {
      attached.attempts = 0;
      this._pending.set(attached, entry);
    }
  }

  private _clear(playerId: number): void {
    const entry = this._players.get(playerId);
    if (!entry) return;
    for (const attached of entry.objects.values()) this._destroy(attached);
    this._players.delete(playerId);
  }

  private _destroy(attached: IAttachedObject): void {
    this._pending.delete(attached);
    if (!attached.object.isExists) return;
    try {
      this._objects.deleteById(attached.object.id);
    } catch (error) {
      this._warnOnce(
        `delete:${attached.data.model}`,
        `attachment ${attached.data.model} could not be deleted: ${String(error)}`,
      );
    }
  }

  private _warnOnce(key: string, message: string): void {
    if (this._warned.has(key)) return;
    this._warned.add(key);
    console.warn(`[rock-mod:client] ${message}`);
  }
}
