import { type ClickEventPayload, type PlayerWeaponShotPayload } from "@vimp-mp/types/client";
import { type IVehicle } from "@RockMod/client/entities/common";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";
import { RockMod } from "@RockMod/client/RockMod";
import { type IEventsBridge } from "../../common/events/IEventsBridge";
import { VIMPDamageEvents } from "./VIMPDamageEvents";
import { type VIMPEventsManager } from "./VIMPEventsManager";

interface IVIMPVehicleEventPayload {
  readonly vehicle?: {
    readonly id?: unknown;
  } | null;
  readonly seat?: unknown;
}

/**
 * Legacy bridge slot for VIMP raw events.
 *
 * Player lifecycle and stream events are handled by `VIMPPlayersManager`,
 * because it can resolve every native `vimp.players.Player` into the stable
 * Rock-Mod `VIMPPlayer` instance before emitting internal `rm::*` events.
 */
export class VIMPEventsBridge implements IEventsBridge {
  private readonly _damage: VIMPDamageEvents;

  public constructor(private readonly _events: VIMPEventsManager) {
    this._damage = new VIMPDamageEvents(_events);
  }

  public registerRawEvents(): void {
    this._damage.register();

    vimp.on("render", () => {
      this._damage.onRender();
      this._events.emitInternal(ClientInternalEventName.Render);
    });

    this._events.register("playerEnterVehicle", (payload) => {
      const event = this._resolveVehicleEventPayload(payload);
      if (!event) return;

      this._events.emitInternal(ClientInternalEventName.PlayerEnterVehicle, event.vehicle, event.seat);
    });

    this._events.register("playerLeaveVehicle", (payload) => {
      const event = this._resolveVehicleEventPayload(payload);
      if (!event) return;

      this._events.emitInternal(ClientInternalEventName.PlayerLeaveVehicle, event.vehicle, event.seat);
    });

    // One event per local shot; the internal event carries no arguments, the payload feeds the legacy damage emulation.
    this._events.register("playerWeaponShot", (payload) => {
      this._events.emitInternal(ClientInternalEventName.PlayerWeaponShot);
      this._damage.onShot(payload as PlayerWeaponShotPayload);
    });

    this._events.register("click", (payload) => this._emitClick(payload as ClickEventPayload));
  }

  public registerServerEvents(): void {
    // No-op: ранее тут жил handler для cooperation `rm::clientReady`-ответа.
    // Теперь это responsibility `VIMPPlayersManager`.
  }

  // The internal event knows only left/right buttons; VIMP reports no world hit, so those fields stay null.
  private _emitClick(payload: ClickEventPayload): void {
    if (payload.button === "middle") return;

    this._events.emitInternal(ClientInternalEventName.Click, {
      absoluteX: payload.x,
      absoluteY: payload.y,
      upOrDown: payload.state,
      leftOrRight: payload.button,
      relativeX: payload.relativeX,
      relativeY: payload.relativeY,
      worldPosition: null,
      hitEntity: null,
    });
  }

  private _resolveVehicleEventPayload(payload: unknown): { vehicle: IVehicle; seat: number } | null {
    const vimpPayload = payload as IVIMPVehicleEventPayload | null;
    const vimpVehicleId = vimpPayload?.vehicle?.id;

    if (typeof vimpVehicleId !== "number" || !Number.isFinite(vimpVehicleId)) {
      return null;
    }

    const rawSeat = Number(vimpPayload?.seat);
    const seat = Number.isFinite(rawSeat) ? rawSeat : -1;

    try {
      const vehicle = RockMod.instance.vehicles.registerById(vimpVehicleId);
      return { vehicle, seat };
    } catch {
      return null;
    }
  }
}
