import { Vector3D } from "@shared/common/utils";
import {
  RAGE_TRAILER_SIGNAL_EVENT,
  VEHICLE_TRAILER_META,
  type VehicleHitchKind,
  type VehicleTrailerSignal,
  readVehicleTrailerMeta,
} from "@shared/internal/vehicleTrailerMeta";
import { type RageVehicle } from "./RageVehicle";

/** The native pulls a trailer within this distance onto the hitch. */
const HITCH_SNAP_RADIUS_M = 30;

/** The tow hook takes the vehicle by its rear axle, without an offset. */
const TOW_HOOK_OFFSET = new Vector3D(0, 0, 0);

const TICK_INTERVAL_MS = 250;

/**
 * Attempts in a row to restore one forced hitch: a stuck or flipped trailer would call the native forever.
 * A successful hitch, a new record from the server and the cab streaming in again reset it.
 */
const REATTACH_ATTEMPT_LIMIT = 30;

interface IHitchState {
  cab: number;
  kind: VehicleHitchKind;
  forced: boolean;
  watcher: number | null;
  attempts: number;
  /** The pair was seen hitched since this record: a client streaming in sees it apart before the game draws it. */
  seenAttached: boolean;
  /** The signal for this record is sent; the answer comes as a new record. */
  signalled: boolean;
}

function isVehicle(entity: EntityMp): entity is VehicleMp {
  return (entity.type as string) === "vehicle";
}

/** Hitches every pair the server keeps in the trailer variable; the watcher reports a break to the server. */
export class RageTrailerHitchSync {
  /** Trailer remote id → hitch; kept while the cab is out of stream so the pair is hitched again on stream-in. */
  private readonly _hitches = new Map<number, IHitchState>();

  private _lastTickAt = 0;

  public constructor(private readonly _resolve: (mpVehicle: VehicleMp) => RageVehicle | null) {
    mp.events.addDataHandler(VEHICLE_TRAILER_META, (entity: EntityMp, value: unknown) => {
      if (isVehicle(entity)) this._sync(entity.remoteId, value);
    });
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (!isVehicle(entity)) return;
      this._sync(entity.remoteId, entity.getVariable(VEHICLE_TRAILER_META));
      this._hitches.forEach((hitch, trailerId) => {
        if (hitch.cab !== entity.remoteId) return;
        hitch.attempts = 0;
        this._apply(trailerId, hitch);
      });
    });
    mp.events.add("render", () => {
      try {
        this._tick();
      } catch (error) {
        console.warn("[TrailerHitchSync] failed to check hitches:", error);
      }
    });
  }

  private _sync(trailerId: number, value: unknown): void {
    const meta = readVehicleTrailerMeta(value);
    if (!meta) {
      this._unhitch(trailerId);
      return;
    }
    const hitch: IHitchState = { ...meta, attempts: 0, seenAttached: false, signalled: false };
    this._hitches.set(trailerId, hitch);
    this._apply(trailerId, hitch);
  }

  private _tick(): void {
    if (this._hitches.size === 0) return;
    const now = Date.now();
    if (now - this._lastTickAt < TICK_INTERVAL_MS) return;
    this._lastTickAt = now;
    const localId = mp.players.local ? mp.players.local.remoteId : null;

    this._hitches.forEach((hitch, trailerId) => {
      const isWatcher = !hitch.signalled && localId !== null && hitch.watcher === localId;
      const trailer = this._vehicle(trailerId);
      const cab = this._vehicle(hitch.cab);
      if (!trailer || !cab) {
        if (isWatcher) this._signal(hitch, trailerId, "resign");
        return;
      }
      if (this._isHitched(hitch.kind, cab, trailer)) {
        hitch.attempts = 0;
        hitch.seenAttached = true;
        return;
      }
      if (hitch.forced) {
        if (hitch.attempts >= REATTACH_ATTEMPT_LIMIT) return;
        hitch.attempts += 1;
        this._apply(trailerId, hitch);
        return;
      }
      if (isWatcher && hitch.seenAttached) this._signal(hitch, trailerId, "detached");
    });
  }

  // Idempotent: while one of the pair is out of stream the hitch waits for its stream-in.
  private _apply(trailerId: number, hitch: IHitchState): void {
    const trailer = this._vehicle(trailerId);
    const cab = this._vehicle(hitch.cab);
    if (!trailer || !cab) return;
    if (hitch.kind === "tow") cab.attachToTowHook(trailer, true, TOW_HOOK_OFFSET);
    else cab.attachTrailer(trailer, HITCH_SNAP_RADIUS_M);
  }

  private _unhitch(trailerId: number): void {
    const hitch = this._hitches.get(trailerId);
    if (!hitch) return;
    this._hitches.delete(trailerId);
    const cab = this._vehicle(hitch.cab);
    if (!cab) return;
    if (hitch.kind === "tow") {
      const trailer = this._vehicle(trailerId);
      if (trailer) cab.detachFromTowHook(trailer);
      return;
    }
    cab.detachTrailer();
  }

  private _isHitched(kind: VehicleHitchKind, cab: RageVehicle, trailer: RageVehicle): boolean {
    return kind === "tow" ? cab.towHookedHandle === trailer.handle : cab.hasTrailerAttached;
  }

  private _signal(hitch: IHitchState, trailerId: number, signal: VehicleTrailerSignal): void {
    hitch.signalled = true;
    mp.events.callRemote(RAGE_TRAILER_SIGNAL_EVENT, trailerId, signal);
  }

  /** The vehicle when it is streamed in (has a handle), otherwise `null`. */
  private _vehicle(remoteId: number): RageVehicle | null {
    const mpVehicle = mp.vehicles.atRemoteId(remoteId);
    if (!mpVehicle || !mp.vehicles.exists(mpVehicle) || !mpVehicle.handle) return null;
    return this._resolve(mpVehicle);
  }
}
