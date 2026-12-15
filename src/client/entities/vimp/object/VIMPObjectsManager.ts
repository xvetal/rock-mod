import { type Object as VimpObject, type StreamSyncedMetaChangePayload } from "@vimp-mp/types/client";
import { type VIMPEventsManager } from "@RockMod/client/net/vimp/events/VIMPEventsManager";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";
import { type Vector2D, type Vector3D } from "@shared/common/utils";
import { type IObjectCreateOptions, type IObjectsManager } from "../../common/object/IObjectsManager";
import { type IWorldObjectsIterator } from "../../common/worldObject/IWorldObjectsIterator";
import { VIMPObject } from "./VIMPObject";
import { VIMPLocalObject } from "./VIMPLocalObject";
import { applyObjectPhysicsMeta } from "../../common/object/applyObjectPhysicsMeta";
import { OBJECT_PHYSICS_META } from "@shared/internal/objectPhysicsMeta";
import { isSeenInDimension } from "../dimension/VIMPLocalDimension";

type ManagedObject = VIMPObject | VIMPLocalObject;

/** Ids of client-created objects; far above the platform's wrapper ids, which start at 0 and are reused. */
const LOCAL_OBJECT_ID_BASE = 0x40000000;

/** Client-created objects exist in the game only near the player, as RAGE streams them. */
const STREAM_IN_DISTANCE = 300;

const STREAM_OUT_DISTANCE = 330;

const STREAM_TICK_MS = 250;

/** Spreads a burst of nearby objects over several ticks so a teleport does not stall a frame. */
const MAX_SPAWNS_PER_TICK = 25;

export class VIMPObjectsManager implements IObjectsManager {
  private readonly _objects = new Map<number, ManagedObject>();

  private readonly _objectsByRemoteId = new Map<number, VIMPObject>();

  private readonly _localObjects = new Set<VIMPLocalObject>();

  private _nextLocalId = LOCAL_OBJECT_ID_BASE;

  private _lastStreamTick = 0;

  private readonly _iterator: IWorldObjectsIterator<ManagedObject> = {
    all: (): IterableIterator<ManagedObject> => this._filter(() => true),
    dimension: (value: number): IterableIterator<ManagedObject> => this._filter((object) => object.dimension === value),
    range2D: (center: Vector2D, range: number): IterableIterator<ManagedObject> =>
      this._filter((object) => {
        const position = object.position;
        const squaredDistance = (position.x - center.x) ** 2 + (position.y - center.y) ** 2;
        return squaredDistance <= range * range;
      }),
    range3D: (center: Vector3D, range: number): IterableIterator<ManagedObject> =>
      this._filter((object) => object.position.isInRange(center, range)),
  };

  public constructor(private readonly _events: VIMPEventsManager) {
    this._registerLifecycleEvents();
    this.syncWithMpPool();
    vimp.on("render", () => this._streamTick());
  }

  public create(options: IObjectCreateOptions): VIMPLocalObject {
    const object = new VIMPLocalObject(
      this._nextLocalId++,
      options.model,
      options.position,
      options.rotation,
      options.dimension,
      options.alpha,
      (destroyed) => {
        this._localObjects.delete(destroyed);
        this._objects.delete(destroyed.id);
        this._events.emitInternal(ClientInternalEventName.EntityDestroyed, destroyed);
      },
    );
    this._objects.set(object.id, object);
    this._localObjects.add(object);
    this._events.emitInternal(ClientInternalEventName.EntityCreated, object);

    // Nearby objects get their game entity at once, as callers often use the handle right after create.
    const player = this._localPlayerState();
    if (player && this._shouldStream(object, player, STREAM_IN_DISTANCE)) {
      if (!object.spawn()) {
        // A failed create leaves no wrapper behind, or the streamer would spawn it later as an object nobody owns.
        object.destroy();
        throw new Error(`VIMPObjectsManager.create: vimp.objects.create failed for model "${options.model}"`);
      }
      this._events.emitInternal(ClientInternalEventName.EntityStreamIn, object);
    }
    return object;
  }

  public syncWithMpPool(): void {
    this._pruneDestroyed();

    for (const vimpObject of vimp.objects.all) {
      if (vimpObject.isRemote) this._register(vimpObject);
    }
  }

  public registerById(id: number): ManagedObject {
    const existingObject = this.findByID(id);
    if (existingObject) {
      return existingObject;
    }

    throw new Error(`VIMPObjectsManager.registerById(${id}): object not found.`);
  }

  public unregisterById(id: number): ManagedObject {
    return this.deleteById(id);
  }

  public findByID(id: number): ManagedObject | null {
    const object = this._objects.get(id) ?? null;
    if (object && !object.isExists) {
      this._unregister(object);
    } else if (object) {
      return object;
    }

    // Client-created objects live only in this manager; the platform pool holds their transient game entities.
    const vimpObject = vimp.objects.getById(id);
    if (!vimpObject?.isRemote) {
      return null;
    }

    return this._register(vimpObject);
  }

  public getByID(id: number): ManagedObject {
    const object = this.findByID(id);
    if (!object) {
      throw new Error(`VIMPObjectsManager.getByID(${id}): object not found.`);
    }
    return object;
  }

  public findByRemoteID(remoteId: number): VIMPObject | null {
    const object = this._objectsByRemoteId.get(remoteId) ?? null;
    if (object && !object.isExists) {
      this._unregister(object);
    } else if (object) {
      return object;
    }

    const vimpObject = vimp.objects.getByRemoteId(remoteId);
    if (!vimpObject) {
      return null;
    }

    return this._register(vimpObject);
  }

  public getByRemoteID(remoteId: number): VIMPObject {
    const object = this.findByRemoteID(remoteId);
    if (!object) {
      throw new Error(`VIMPObjectsManager.getByRemoteID(${remoteId}): object not found.`);
    }
    return object;
  }

  public deleteById(id: number): ManagedObject {
    const object = this.getByID(id);
    object.destroy();
    return object;
  }

  public get iterator(): IWorldObjectsIterator<ManagedObject> {
    return this._iterator;
  }

  private _register(vimpObject: VimpObject): VIMPObject {
    const existingObject = this._findRegistered(vimpObject);
    if (existingObject && existingObject.isExists) {
      return existingObject;
    }
    if (existingObject) {
      this._unregister(existingObject);
    }

    const object = new VIMPObject(vimpObject);
    this._objects.set(object.id, object);
    if (object.remoteId !== null) {
      this._objectsByRemoteId.set(object.remoteId, object);
    }
    return object;
  }

  private _unregister(object: ManagedObject): void {
    if (this._objects.get(object.id) === object) this._objects.delete(object.id);
    if (object.remoteId !== null) {
      this._objectsByRemoteId.delete(object.remoteId);
    }
  }

  private _findRegistered(vimpObject: VimpObject): VIMPObject | null {
    if (vimpObject.remoteId !== null) {
      const byRemote = this._objectsByRemoteId.get(vimpObject.remoteId);
      if (byRemote) return byRemote;
    }
    const byId = this._objects.get(vimpObject.id);
    return byId instanceof VIMPObject ? byId : null;
  }

  private _registerLifecycleEvents(): void {
    vimp.on("objectCreated", (vimpObject: VimpObject | null) => {
      if (!vimpObject?.isRemote) return;
      const object = this._register(vimpObject);
      this._events.emitInternal(ClientInternalEventName.EntityCreated, object);
    });

    vimp.on("objectDestroyed", (vimpObject: VimpObject | null) => {
      if (!vimpObject?.isRemote) return;
      const object = this._findRegistered(vimpObject) ?? this._register(vimpObject);
      this._events.emitInternal(ClientInternalEventName.EntityDestroyed, object);
      this._unregister(object);
    });

    vimp.on("objectStreamIn", (vimpObject: VimpObject | null) => {
      if (!vimpObject?.isRemote) return;
      const object = this._register(vimpObject);
      applyObjectPhysicsMeta(object);
      this._events.emitInternal(ClientInternalEventName.EntityStreamIn, object);
    });

    vimp.on("objectStreamOut", (vimpObject: VimpObject | null) => {
      if (!vimpObject?.isRemote) return;
      const object = this._findRegistered(vimpObject) ?? this._register(vimpObject);
      this._events.emitInternal(ClientInternalEventName.EntityStreamOut, object);
    });

    // Physics meta may arrive after the object streamed in; apply it when it changes too.
    vimp.on("streamSyncedMetaChange", (payload: StreamSyncedMetaChangePayload): void => {
      if (payload?.entityType !== vimp.entities.ENTITY_TYPE.Object) return;
      if (payload.key !== OBJECT_PHYSICS_META.frozen && payload.key !== OBJECT_PHYSICS_META.collidable) return;
      this._applyPhysicsChange(payload);
    });
  }

  private _applyPhysicsChange(payload: StreamSyncedMetaChangePayload): void {
    const vimpObject = vimp.objects.getByRemoteId(payload.entityId);
    if (!vimpObject?.isRemote || !vimpObject.handle) return;
    const object = this._register(vimpObject);
    try {
      if (payload.key === OBJECT_PHYSICS_META.frozen) {
        if (payload.newValue === true) object.freezePosition(true);
        else if (payload.oldValue === true) object.freezePosition(false);
      } else if (payload.newValue === true) {
        object.setCollision(true, true);
      }
    } catch (error) {
      console.warn(`[VIMPObjectsManager] failed to apply ${payload.key} to object ${payload.entityId}:`, error);
    }
  }

  private _localPlayerState(): { x: number; y: number; z: number; dimension: number } | null {
    const local = vimp.players.local;
    if (!local) return null;
    const { x, y, z } = local.position;
    return { x, y, z, dimension: local.dimension };
  }

  private _shouldStream(
    object: VIMPLocalObject,
    player: { x: number; y: number; z: number; dimension: number },
    distance: number,
  ): boolean {
    if (object.isAttached) return true;
    if (!isSeenInDimension(object.dimension, player.dimension)) return false;
    const position = object.position;
    return (position.x - player.x) ** 2 + (position.y - player.y) ** 2 + (position.z - player.z) ** 2 <= distance ** 2;
  }

  private _streamTick(): void {
    if (this._localObjects.size === 0) return;
    const now = Date.now();
    if (now - this._lastStreamTick < STREAM_TICK_MS) return;
    this._lastStreamTick = now;
    const player = this._localPlayerState();
    if (!player) return;

    let spawns = 0;
    for (const object of this._localObjects) {
      try {
        if (object.isStreamed) {
          if (!this._shouldStream(object, player, STREAM_OUT_DISTANCE) && object.despawn()) {
            this._events.emitInternal(ClientInternalEventName.EntityStreamOut, object);
          }
          continue;
        }
        if (spawns >= MAX_SPAWNS_PER_TICK || !this._shouldStream(object, player, STREAM_IN_DISTANCE)) continue;
        spawns += 1;
        if (object.spawn()) this._events.emitInternal(ClientInternalEventName.EntityStreamIn, object);
      } catch (error) {
        console.error(`[VIMPObjectsManager] failed to stream object ${object.id}:`, error);
      }
    }
  }

  private *_filter(predicate: (object: ManagedObject) => boolean): IterableIterator<ManagedObject> {
    for (const object of this._objects.values()) {
      if (!object.isExists) {
        this._unregister(object);
        continue;
      }

      if (predicate(object)) {
        yield object;
      }
    }
  }

  private _pruneDestroyed(): void {
    for (const object of this._objects.values()) {
      if (!object.isExists) {
        this._unregister(object);
      }
    }
  }
}
