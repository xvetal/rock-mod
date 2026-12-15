/// <reference types="@vimp-mp/types/client" />
import { type IBaseObject } from "@RockMod/client/entities";
import { type VIMPBlipsManager } from "@RockMod/client/entities/vimp/blip/VIMPBlipsManager";
import { type VIMPColshapesManager } from "@RockMod/client/entities/vimp/colshape/VIMPColshapesManager";
import { type VIMPMarkersManager } from "@RockMod/client/entities/vimp/marker/VIMPMarkersManager";
import { type VIMPObjectsManager } from "@RockMod/client/entities/vimp/object/VIMPObjectsManager";
import { type VIMPPedsManager } from "@RockMod/client/entities/vimp/ped/VIMPPedsManager";
import { type VIMPPlayersManager } from "@RockMod/client/entities/vimp/player/VIMPPlayersManager";
import { type VIMPVehiclesManager } from "@RockMod/client/entities/vimp/vehicle/VIMPVehiclesManager";
import { ClientInternalEventName } from "../../common/events/types";
import { type VIMPEventsManager } from "./VIMPEventsManager";

export interface IVIMPSyncedMetaBridgeManagers {
  blips: VIMPBlipsManager;
  colshapes: VIMPColshapesManager;
  markers: VIMPMarkersManager;
  objects: VIMPObjectsManager;
  peds: VIMPPedsManager;
  players: VIMPPlayersManager;
  vehicles: VIMPVehiclesManager;
}

/**
 * Translates VIMP `streamSyncedMetaChange` into Rock-Mod's internal
 * `rm::syncedMetaChange` for stream-synced base objects.
 *
 * A deleted key arrives as `null`, as RAGE reports a reset variable. The stream-in snapshot is kept:
 * VIMP sends it after the stream-in event, so it is the only moment the values become readable.
 */
export class VIMPSyncedMetaBridge {
  private readonly _events: VIMPEventsManager;

  private readonly _managers: IVIMPSyncedMetaBridgeManagers;

  private _registered = false;

  public constructor(events: VIMPEventsManager, managers: IVIMPSyncedMetaBridgeManagers) {
    this._events = events;
    this._managers = managers;
  }

  public register(): void {
    if (this._registered) {
      return;
    }
    this._registered = true;

    vimp.on("streamSyncedMetaChange", (payload) => {
      const object = this._resolveObject(payload.entityType, payload.entityId);
      if (!object) {
        return;
      }

      this._events.emitInternal(
        ClientInternalEventName.SyncedMetaChange,
        object,
        payload.key,
        payload.newValue === undefined ? null : payload.newValue,
        payload.oldValue,
      );
    });
  }

  private _resolveObject(entityType: number, entityId: number): IBaseObject | null {
    switch (entityType) {
      case vimp.entities.ENTITY_TYPE.Player:
        return this._managers.players.findByRemoteId(entityId);
      case vimp.entities.ENTITY_TYPE.Vehicle:
        return this._managers.vehicles.findByRemoteID(entityId);
      case vimp.entities.ENTITY_TYPE.Object:
        return this._managers.objects.findByRemoteID(entityId);
      case vimp.entities.ENTITY_TYPE.Ped:
        return this._managers.peds.findByRemoteID(entityId);
      case vimp.entities.ENTITY_TYPE.Marker:
        return this._managers.markers.findByRemoteID(entityId);
      case vimp.entities.ENTITY_TYPE.Blip:
        return this._managers.blips.findByRemoteID(entityId);
      case vimp.entities.ENTITY_TYPE.Colshape:
        return this._managers.colshapes.findByRemoteID(entityId);
      default:
        return null;
    }
  }
}
