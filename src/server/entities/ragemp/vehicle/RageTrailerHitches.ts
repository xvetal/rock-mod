import {
  RAGE_TRAILER_SIGNAL_EVENT,
  VEHICLE_TRAILER_META,
  type IVehicleTrailerMeta,
  type VehicleHitchKind,
  type VehicleTrailerDetachReason,
} from "../../../../shared/internal/vehicleTrailerMeta";
import { type IVehicle, type IVehicleHitch } from "../../common/vehicle/IVehicle";
import { type IPlayer } from "../../common/player/IPlayer";
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";

/** Players farther from the cab do not stream the pair, so they cannot see it come apart. */
const WATCHER_SEARCH_RADIUS_M = 300;

interface IHitchRecord {
  cabId: number;
  kind: VehicleHitchKind;
  forced: boolean;
  watcherId: number | null;
}

/**
 * RAGE has no server hitch: the hitch lives in a variable of the towed vehicle, every client hitches the pair,
 * and one watcher (driver, passenger, then the nearest player) reports the pair coming apart.
 */
class RageTrailerHitches {
  private readonly _hitches = new Map<number, IHitchRecord>();

  private _listening = false;

  public get(trailer: IVehicle): IVehicleHitch | null {
    const record = this._hitches.get(trailer.id);
    if (!record) return null;
    return { tractor: RockMod.instance.vehicles.findByID(record.cabId), kind: record.kind, forced: record.forced };
  }

  public set(trailer: IVehicle, cab: IVehicle | null, kind: VehicleHitchKind, forced: boolean): boolean {
    this._listen();
    if (cab === null) {
      const record = this._hitches.get(trailer.id);
      if (!record) return false;
      this._end(trailer, record, "script");
      return true;
    }

    const refusal = this._refusal(trailer, cab);
    if (refusal !== null) {
      console.warn(`[rock-mod] Hitch of vehicle ${trailer.id} to ${cab.id} refused: ${refusal}`);
      return false;
    }

    const previous = this._hitches.get(trailer.id);
    if (previous && previous.cabId !== cab.id) this._end(trailer, previous, "script");

    const record: IHitchRecord = { cabId: cab.id, kind, forced, watcherId: this._pickWatcher(cab, null) };
    this._hitches.set(trailer.id, record);
    this._publish(trailer, record);
    return true;
  }

  /** The vehicle left: hitches it took part in end with `destroyed`. */
  public forgetVehicle(vehicle: IVehicle): void {
    for (const [trailerId, record] of Array.from(this._hitches)) {
      if (trailerId !== vehicle.id && record.cabId !== vehicle.id) continue;
      this._hitches.delete(trailerId);
      const trailer = trailerId === vehicle.id ? vehicle : RockMod.instance.vehicles.findByID(trailerId);
      const cab = record.cabId === vehicle.id ? vehicle : RockMod.instance.vehicles.findByID(record.cabId);
      if (trailer && trailer !== vehicle) trailer.setNetData(VEHICLE_TRAILER_META, null);
      if (trailer) this._emitDetached(trailer, cab, "destroyed");
    }
  }

  /** One of the pair moved to another dimension: the hitch ends there. */
  public onDimensionChange(vehicle: IVehicle): void {
    for (const [trailerId, record] of Array.from(this._hitches)) {
      if (trailerId !== vehicle.id && record.cabId !== vehicle.id) continue;
      const trailer = RockMod.instance.vehicles.findByID(trailerId);
      const cab = RockMod.instance.vehicles.findByID(record.cabId);
      if (trailer && cab && trailer.dimension === cab.dimension) continue;
      if (trailer) this._end(trailer, record, "dimension");
      else this._hitches.delete(trailerId);
    }
  }

  private _refusal(trailer: IVehicle, cab: IVehicle): string | null {
    if (!trailer.isExists || !cab.isExists) return "a vehicle is gone";
    if (trailer.id === cab.id) return "the same vehicle";
    if (trailer.dimension !== cab.dimension) return "another dimension";
    if (this._hitches.has(cab.id)) return "the cab is towed itself";
    for (const [trailerId, record] of this._hitches) {
      if (record.cabId === cab.id && trailerId !== trailer.id) return "the cab already tows another vehicle";
    }
    return null;
  }

  private _end(trailer: IVehicle, record: IHitchRecord, reason: VehicleTrailerDetachReason): void {
    this._hitches.delete(trailer.id);
    trailer.setNetData(VEHICLE_TRAILER_META, null);
    this._emitDetached(trailer, RockMod.instance.vehicles.findByID(record.cabId), reason);
  }

  private _emitDetached(trailer: IVehicle, cab: IVehicle | null, reason: VehicleTrailerDetachReason): void {
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.VehicleTrailerDetached, trailer, cab, reason);
  }

  private _publish(trailer: IVehicle, record: IHitchRecord): void {
    const meta: IVehicleTrailerMeta = {
      cab: record.cabId,
      kind: record.kind,
      forced: record.forced,
      watcher: record.watcherId,
    };
    trailer.setNetData(VEHICLE_TRAILER_META, meta);
  }

  private _onSignal(player: IPlayer, trailerId: number, signal: unknown): void {
    const record = this._hitches.get(trailerId);
    // Only the watcher reports: otherwise one break arrives once per client that streams the pair.
    if (!record || record.watcherId !== player.id) return;
    const trailer = RockMod.instance.vehicles.findByID(trailerId);
    if (!trailer) {
      this._hitches.delete(trailerId);
      return;
    }
    if (signal === "resign") {
      this._reassign(trailer, record, player.id);
      return;
    }
    // A forced pair is hitched again by the clients; a break report can only be stale.
    if (signal === "detached" && !record.forced) this._end(trailer, record, "physics");
  }

  // The record is published again only on a real change: clients take every new record as a new hitch.
  private _reassign(trailer: IVehicle, record: IHitchRecord, excludedId: number | null): void {
    const cab = RockMod.instance.vehicles.findByID(record.cabId);
    const watcherId = cab ? this._pickWatcher(cab, excludedId) : null;
    if (watcherId === record.watcherId) return;
    record.watcherId = watcherId;
    this._publish(trailer, record);
  }

  private _refreshCab(cabId: number, excludedId: number | null): void {
    for (const [trailerId, record] of this._hitches) {
      if (record.cabId !== cabId) continue;
      const trailer = RockMod.instance.vehicles.findByID(trailerId);
      if (trailer) this._reassign(trailer, record, excludedId);
    }
  }

  private _pickWatcher(cab: IVehicle, excludedId: number | null): number | null {
    const driver = cab.driver;
    if (driver && driver.id !== excludedId) return driver.id;
    for (const passenger of cab.passengers) {
      if (passenger.id !== excludedId) return passenger.id;
    }

    let nearestId: number | null = null;
    let nearest = WATCHER_SEARCH_RADIUS_M * WATCHER_SEARCH_RADIUS_M;
    const { x, y, z } = cab.position;
    for (const player of RockMod.instance.players.iterator.all()) {
      if (player.id === excludedId || !player.isExists || player.dimension !== cab.dimension) continue;
      const p = player.position;
      const distance = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
      if (distance >= nearest) continue;
      nearest = distance;
      nearestId = player.id;
    }
    return nearestId;
  }

  private _listen(): void {
    if (this._listening) return;
    this._listening = true;
    mp.events.add(RAGE_TRAILER_SIGNAL_EVENT, (mpPlayer: PlayerMp, trailerId: unknown, signal: unknown) => {
      const player = RockMod.instance.players.findByID(mpPlayer.id);
      if (player && typeof trailerId === "number") this._onSignal(player, trailerId, signal);
    });
    RockMod.instance.net.events.onInternal({
      [ServerInternalEventName.PlayerEnterVehicle]: (_player: IPlayer, vehicle: IVehicle): void =>
        this._refreshCab(vehicle.id, null),
      [ServerInternalEventName.PlayerExitVehicle]: (player: IPlayer, vehicle: IVehicle): void =>
        this._refreshCab(vehicle.id, player.id),
      [ServerInternalEventName.PlayerQuit]: (player: IPlayer): void => {
        for (const [trailerId, record] of this._hitches) {
          if (record.watcherId !== player.id) continue;
          const trailer = RockMod.instance.vehicles.findByID(trailerId);
          if (trailer) this._reassign(trailer, record, player.id);
        }
      },
    });
  }
}

export const rageTrailerHitches = new RageTrailerHitches();
