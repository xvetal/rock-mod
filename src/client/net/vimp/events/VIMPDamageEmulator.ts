import { type PlayerWeaponShotPayload } from "@vimp-mp/types/client";
import { type IEntity, type IPlayer } from "@RockMod/client/entities/common";
import { ClientInternalEventName } from "@RockMod/client/net/common/events/types";
import { RockMod } from "@RockMod/client/RockMod";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { type VIMPEventsManager } from "./VIMPEventsManager";

/** After a shot peds are checked every frame; the game applies a hit within a few frames. */
const SHOT_WINDOW_MS = 500;
/** Between shots peds are checked this often, which catches melee hits. */
const IDLE_SCAN_MS = 100;

/** Ped bone tags (`SKEL_*`) to the ragdoll component numbers RAGE reports as `boneIndex`. */
const COMPONENT_BY_BONE_TAG: ReadonlyMap<number, number> = new Map([
  [0, 0], // SKEL_ROOT
  [11816, 0], // SKEL_Pelvis
  [58271, 1], // SKEL_L_Thigh
  [63931, 2], // SKEL_L_Calf
  [14201, 3], // SKEL_L_Foot
  [2108, 3], // SKEL_L_Toe0
  [51826, 4], // SKEL_R_Thigh
  [36864, 5], // SKEL_R_Calf
  [20781, 6], // SKEL_R_Foot
  [38353, 6], // SKEL_R_Toe0
  [57597, 7], // SKEL_Spine_Root
  [23553, 7], // SKEL_Spine0
  [24816, 8], // SKEL_Spine1
  [24817, 9], // SKEL_Spine2
  [24818, 10], // SKEL_Spine3
  [64729, 11], // SKEL_L_Clavicle
  [45509, 12], // SKEL_L_UpperArm
  [61163, 13], // SKEL_L_Forearm
  [18905, 14], // SKEL_L_Hand
  [10706, 15], // SKEL_R_Clavicle
  [40269, 16], // SKEL_R_UpperArm
  [28252, 17], // SKEL_R_Forearm
  [57005, 18], // SKEL_R_Hand
  [39317, 19], // SKEL_Neck_1
  [31086, 20], // SKEL_Head
  [12844, 20], // IK_Head
]);

/**
 * `rm::outgoingDamage` and `rm::incomingDamage` on VIMP, which has no damage events.
 * Outgoing: peds the game marks as damaged by the local ped; players, vehicles and objects are not reported.
 * Incoming: losses of the local ped's health and armour, after the game applied them.
 * `cancel()` cannot undo damage here and reports that once.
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
    this._guard(() => this._scanPeds(this._lastShotAt));
  }

  public onRender(): void {
    const now = Date.now();
    this._guard(() => {
      if (now - this._lastShotAt <= SHOT_WINDOW_MS || now - this._lastScanAt >= IDLE_SCAN_MS) {
        this._scanPeds(now);
      }
      this._watchLocal();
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
      cancel: () => this._reportCancel("outgoing"),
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
      cancel: () => this._reportCancel("incoming"),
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
    return COMPONENT_BY_BONE_TAG.get(result.outbone) ?? -1;
  }

  private _reportCancel(direction: "incoming" | "outgoing"): void {
    reportUnsupportedOnce(
      `damage:cancel:${direction}`,
      `rm::${direction}Damage cancel() has no effect on VIMP: the damage is already applied ` +
        "(capabilities.combat.damageCancel=false). Decide player damage on the server.",
    );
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
