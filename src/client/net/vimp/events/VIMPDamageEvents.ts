import {
  type Ped as VIMPPed,
  type Player as VIMPPlayer,
  type PlayerDamageDealtPayload,
  type PlayerDamageTakenPayload,
  type PlayerWeaponShotPayload,
  type Vehicle as VIMPVehicle,
} from "@vimp-mp/types/client";
import { type IEntity, type IPlayer } from "@RockMod/client/entities/common";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";
import { RockMod } from "@RockMod/client/RockMod";
import { boneComponent, reportDamageCancel } from "./VIMPDamageBones";
import { VIMPDamageEmulator } from "./VIMPDamageEmulator";
import { type VIMPEventsManager } from "./VIMPEventsManager";

export function vimpSupportsDamageEvents(): boolean {
  return vimp.supportsDamageEvents === true;
}

/**
 * `rm::incomingDamage` and `rm::outgoingDamage` on VIMP, from `playerDamageTaken` and `playerDamageDealt`.
 * VIMP fires them after the damage is applied, so `cancel()` only reports that once.
 * The platform events are subscribed only while rock-mod has listeners: VIMP tracks peds only then.
 */
export class VIMPDamageEvents {
  // TODO(remove): emulation for clients without the damage events; drop once stands run a client that has them.
  private readonly _legacy: VIMPDamageEmulator | null;

  public constructor(private readonly _events: VIMPEventsManager) {
    this._legacy = vimpSupportsDamageEvents() ? null : new VIMPDamageEmulator(_events);
  }

  public register(): void {
    if (this._legacy) return;
    this._events.watchListeners(ClientInternalEventName.IncomingDamage, (listening) => {
      if (listening) vimp.on("playerDamageTaken", this._onTaken);
      else vimp.off("playerDamageTaken", this._onTaken);
    });
    this._events.watchListeners(ClientInternalEventName.OutgoingDamage, (listening) => {
      if (listening) vimp.on("playerDamageDealt", this._onDealt);
      else vimp.off("playerDamageDealt", this._onDealt);
    });
  }

  public onRender(): void {
    this._legacy?.onRender();
  }

  public onShot(payload: PlayerWeaponShotPayload | null | undefined): void {
    this._legacy?.onShot(payload);
  }

  private readonly _onTaken = (payload: PlayerDamageTakenPayload): void => {
    this._events.emitInternal(ClientInternalEventName.IncomingDamage, {
      source: this._resolveEntity(payload.source),
      sourcePlayer: this._resolvePlayer(payload.sourcePlayer),
      target: this._rockMod?.players.findLocalPlayer() ?? null,
      weaponHash: Number(payload.weapon) >>> 0,
      boneIndex: boneComponent(payload.bone),
      nativeDamage: payload.health + payload.armour,
      cancel: () => reportDamageCancel("incoming"),
    });
  };

  private readonly _onDealt = (payload: PlayerDamageDealtPayload): void => {
    this._events.emitInternal(ClientInternalEventName.OutgoingDamage, {
      source: this._rockMod?.players.findLocalPlayer() ?? null,
      target: this._resolveEntity(payload.target),
      targetPlayer: this._resolvePlayer(payload.targetPlayer),
      weaponHash: Number(payload.weapon) >>> 0,
      boneIndex: boneComponent(payload.bone),
      nativeDamage: payload.health + payload.armour,
      cancel: () => reportDamageCancel("outgoing"),
    });
  };

  private _resolveEntity(entity: VIMPPlayer | VIMPPed | VIMPVehicle | null): IEntity | null {
    if (!entity) return null;
    const rockMod = this._rockMod;
    if (!rockMod) return null;
    try {
      if (vimp.players.getById(entity.id) === entity) return rockMod.players.findByID(entity.id) ?? null;
      if (vimp.peds.getById(entity.id) === entity) return rockMod.peds.registerById(entity.id);
      if (vimp.vehicles.getById(entity.id) === entity) return rockMod.vehicles.registerById(entity.id);
    } catch {
      return null;
    }
    return null;
  }

  private _resolvePlayer(player: VIMPPlayer | null): IPlayer | null {
    return player ? (this._rockMod?.players.findByID(player.id) ?? null) : null;
  }

  private get _rockMod(): RockMod | null {
    try {
      return RockMod.instance;
    } catch {
      return null;
    }
  }
}
