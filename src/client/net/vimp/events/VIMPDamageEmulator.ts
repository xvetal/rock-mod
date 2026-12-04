import { type PlayerWeaponShotPayload } from "@vimp-mp/types/client";
import { type IEntity, type IPlayer } from "@RockMod/client/entities/common";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";
import { RockMod } from "@RockMod/client/RockMod";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { boneComponent, reportDamageCancel } from "./VIMPDamageBones";
import { type VIMPEventsManager } from "./VIMPEventsManager";

/** After a shot peds are checked every frame; the game applies a hit within a few frames. */
const SHOT_WINDOW_MS = 500;
/** Between shots peds are checked this often, which catches melee hits. */
const IDLE_SCAN_MS = 100;

/**
 * TODO(remove): `rm::outgoingDamage`/`rm::incomingDamage` for VIMP clients without `playerDamageTaken`/`playerDamageDealt`.
 * Outgoing: peds the game marks as damaged by the local ped. Incoming: any loss of the local ped's pools.
 * Each side runs only while it has listeners. Delete with `VIMPDamageEvents._legacy` once stands have the events.
 */
export class VIMPDamageEmulator {
  /** Health plus armour of each streamed ped at the previous check, by VIMP ped id. */
  private readonly _pedPools = new Map<number, number>();

  private _lastShotAt = -Infinity;

  private _lastShotWeapon = 0;

  private _lastScanAt = -Infinity;

  private _localHandle = 0;

  private _localPools: { health: number; armour: number } | null = null;

  public constructor(private readonly _events: VIMPEventsManager) {}

  public onShot(payload: PlayerWeaponShotPayload | null | undefined): void {
    this._lastShotAt = Date.now();
    this._lastShotWeapon = Number(payload?.weapon) >>> 0;
    if (!this._events.hasListeners(ClientInternalEventName.OutgoingDamage)) return;
    this._guard(() => this._scanPeds(this._lastShotAt));
  }

  public onRender(): void {
    const now = Date.now();
    this._guard(() => {
      if (!this._events.hasListeners(ClientInternalEventName.OutgoingDamage)) {
        this._pedPools.clear();
      } else if (now - this._lastShotAt <= SHOT_WINDOW_MS || now - this._lastScanAt >= IDLE_SCAN_MS) {
        this._scanPeds(now);
      }
      if (this._events.hasListeners(ClientInternalEventName.IncomingDamage)) this._watchLocal();
      else this._localPools = null;
    });
  }

  /** A failing check must not stop the frame's other handlers; the failure is logged once. */
  private _guard(check: () => void): void {
    try {
      check();
    } catch (error) {
      reportUnsupportedOnce("damage:emulation", `VIMPDamageEmulator failed: ${String(error)}`);
    }
  }

  private _scanPeds(now: number): void {
    this._lastScanAt = now;
    const localHandle = vimp.players.local?.handle ?? 0;
    if (!localHandle) return;

    const natives = vimp.natives;
    const seen = new Set<number>();
    for (const vimpPed of vimp.peds.all) {
      const handle = vimpPed.handle;
      if (!handle || handle === localHandle) continue;
      seen.add(vimpPed.id);

      const pools = natives.entity.getEntityHealth(handle) + natives.ped.getPedArmour(handle);
      const previous = this._pedPools.get(vimpPed.id);
      this._pedPools.set(vimpPed.id, pools);
      if (!natives.entity.hasEntityBeenDamagedByEntity(handle, localHandle, true)) continue;

      const boneIndex = this._takeComponent(handle);
      natives.entity.clearEntityLastDamageEntity(handle);
      // A record older than the first check is not a hit to report.
      if (previous === undefined) continue;

      const target = this._resolvePed(vimpPed.id);
      if (!target) continue;
      this._emitOutgoing(target, boneIndex, Math.max(0, previous - pools), now, localHandle);
    }

    for (const id of this._pedPools.keys()) {
      if (!seen.has(id)) this._pedPools.delete(id);
    }
  }

  private _emitOutgoing(target: IEntity, boneIndex: number, damage: number, now: number, localHandle: number): void {
    const weaponHash =
      now - this._lastShotAt <= SHOT_WINDOW_MS
        ? this._lastShotWeapon
        : vimp.natives.weapon.getSelectedPedWeapon(localHandle) >>> 0;

    this._events.emitInternal(ClientInternalEventName.OutgoingDamage, {
      source: this._localPlayer(),
      target,
      targetPlayer: null,
      weaponHash,
      boneIndex,
      nativeDamage: damage,
      cancel: () => reportDamageCancel("outgoing"),
    });
  }

  private _watchLocal(): void {
    const handle = vimp.players.local?.handle ?? 0;
    const natives = vimp.natives;
    if (!handle || natives.entity.isEntityDead(handle, false)) {
      this._localPools = null;
      return;
    }

    const health = natives.entity.getEntityHealth(handle);
    const armour = natives.ped.getPedArmour(handle);
    const previous = handle === this._localHandle ? this._localPools : null;
    this._localHandle = handle;
    this._localPools = { health, armour };
    if (!previous) return;

    const damage = Math.max(0, previous.health - health) + Math.max(0, previous.armour - armour);
    if (damage <= 0) return;

    const source = this._findLocalAttacker(handle);
    const local = this._localPlayer();
    this._events.emitInternal(ClientInternalEventName.IncomingDamage, {
      source: source?.entity ?? null,
      sourcePlayer: source?.player ?? null,
      target: local,
      weaponHash: source ? natives.weapon.getSelectedPedWeapon(source.handle) >>> 0 : 0,
      boneIndex: this._takeComponent(handle),
      nativeDamage: damage,
      cancel: () => reportDamageCancel("incoming"),
    });
  }

  /** Reads GTA's record without clearing it: the platform owns the local ped's record. */
  private _findLocalAttacker(handle: number): { entity: IEntity; player: IPlayer | null; handle: number } | null {
    const natives = vimp.natives;
    if (!natives.entity.hasEntityBeenDamagedByAnyPed(handle)) return null;

    for (const vimpPlayer of vimp.players.all) {
      const source = vimpPlayer.handle;
      if (!source || !natives.entity.hasEntityBeenDamagedByEntity(handle, source, true)) continue;
      const player = this._rockMod?.players.findByID(vimpPlayer.id) ?? null;
      return player ? { entity: player, player, handle: source } : null;
    }
    for (const vimpPed of vimp.peds.all) {
      const source = vimpPed.handle;
      if (!source || !natives.entity.hasEntityBeenDamagedByEntity(handle, source, true)) continue;
      const ped = this._resolvePed(vimpPed.id);
      return ped ? { entity: ped, player: null, handle: source } : null;
    }
    return null;
  }

  /** Ragdoll component of the last hit bone, `-1` when unknown; clears the bone record. */
  private _takeComponent(handle: number): number {
    const natives = vimp.natives;
    const result = natives.ped.getPedLastDamageBone(handle);
    natives.ped.clearPedLastDamageBone(handle);
    if (!result?.return) return -1;
    return boneComponent(result.outbone);
  }

  private _resolvePed(id: number): IEntity | null {
    try {
      return this._rockMod?.peds.registerById(id) ?? null;
    } catch {
      return null;
    }
  }

  private _localPlayer(): IPlayer | null {
    return this._rockMod?.players.findLocalPlayer() ?? null;
  }

  private get _rockMod(): RockMod | null {
    try {
      return RockMod.instance;
    } catch {
      return null;
    }
  }
}
