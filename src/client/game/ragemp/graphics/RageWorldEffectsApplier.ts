import {
  RAGE_WORLD_EFFECTS_EVENTS,
  type IRageFxExplosion,
  type IRageFxKept,
  type IRageFxOneShot,
  type IRageFxParticle,
  type IRageFxTarget,
} from "@shared/internal/worldEffectsMeta";
import { rageClientDimensions } from "../../../entities/ragemp/worldObject/RageDimensions";

const TICK_MS = 500;
const ASSET_WAIT_MS = 5000;
const ASSET_POLL_MS = 50;

interface ILive {
  spec: IRageFxKept;
  handle: number;
  /** Game handle of the entity the effect was started on; a re-streamed entity gets a new one. */
  entityHandle: number;
}

function entityOf(target: IRageFxTarget): EntityMp | null {
  const pool =
    target.type === "player"
      ? mp.players
      : target.type === "vehicle"
        ? mp.vehicles
        : target.type === "object"
          ? mp.objects
          : target.type === "ped"
            ? mp.peds
            : null;
  const entity = pool?.atRemoteId(target.remoteId) as EntityMp | undefined;
  return entity && entity.handle ? entity : null;
}

function isPed(target: IRageFxTarget): boolean {
  return target.type === "player" || target.type === "ped";
}

/** Bone index for the entity natives, or `-1` for the ped-bone natives and plain entities. */
function boneIndexOf(entity: EntityMp, target: IRageFxTarget): number {
  if (typeof target.bone === "string") return entity.getBoneIndexByName(target.bone);
  if (typeof target.bone === "number" && !isPed(target)) return target.bone;
  return -1;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function useAsset(asset: string): void {
  mp.game.graphics.useParticleFxAsset(asset);
}

/** Plays the world effects the server sends on RAGE, see `RageWorldEffects` on the server. */
export class RageWorldEffectsApplier {
  private readonly _kept = new Map<number, IRageFxKept>();

  private readonly _live = new Map<number, ILive>();

  private readonly _fires = new Map<number, number>();

  public register(): void {
    mp.events.add(RAGE_WORLD_EFFECTS_EVENTS.particle, (payload: IRageFxOneShot) => {
      void this._playOnce(payload);
    });
    mp.events.add(RAGE_WORLD_EFFECTS_EVENTS.explosion, (blast: IRageFxExplosion) => {
      const p = blast.position;
      mp.game.fire.addExplosion(
        p.x,
        p.y,
        p.z,
        blast.type,
        blast.damageScale,
        blast.audible,
        blast.invisible,
        blast.cameraShake,
        false,
      );
    });
    mp.events.add(RAGE_WORLD_EFFECTS_EVENTS.keep, (list: IRageFxKept[]) => {
      for (const spec of list) {
        this._stop(spec.id);
        this._kept.set(spec.id, spec);
      }
      this._tick();
    });
    mp.events.add(RAGE_WORLD_EFFECTS_EVENTS.drop, (ids: number[]) => {
      for (const id of ids) {
        this._kept.delete(id);
        this._stop(id);
      }
    });
    setInterval(() => {
      try {
        this._tick();
      } catch (error) {
        console.warn("[rock-mod] world effects: failed to apply", error);
      }
    }, TICK_MS);
    mp.events.callRemote(RAGE_WORLD_EFFECTS_EVENTS.request);
  }

  private async _playOnce(payload: IRageFxOneShot): Promise<void> {
    const fx = payload.particle;
    if (!(await this._loadAsset(fx.asset))) return;
    if (fx.color) mp.game.graphics.setParticleFxNonLoopedColour(fx.color.r / 255, fx.color.g / 255, fx.color.b / 255);
    useAsset(fx.asset);
    const target = payload.target;
    const entity = target ? entityOf(target) : null;
    if (!target || !entity) {
      const p = payload.position;
      mp.game.graphics.startParticleFxNonLoopedAtCoord(fx.name, p.x, p.y, p.z, 0, 0, 0, fx.scale, false, false, false);
      return;
    }
    const o = target.offset ?? { x: 0, y: 0, z: 0 };
    if (isPed(target) && typeof target.bone === "number") {
      mp.game.graphics.startParticleFxNonLoopedOnPedBone(
        fx.name,
        entity.handle,
        o.x,
        o.y,
        o.z,
        0,
        0,
        0,
        target.bone,
        fx.scale,
        false,
        false,
        false,
      );
      return;
    }
    mp.game.graphics.startParticleFxNonLoopedOnEntity(
      fx.name,
      entity.handle,
      o.x,
      o.y,
      o.z,
      0,
      0,
      0,
      fx.scale,
      false,
      false,
      false,
    );
  }

  private _tick(): void {
    const local = mp.players.local;
    if (!local || !local.handle) return;
    const dimension = rageClientDimensions.localLogical;
    const me = local.position;
    for (const spec of this._kept.values()) {
      const entity = spec.target ? entityOf(spec.target) : null;
      let wanted: boolean;
      if (spec.target) {
        wanted = entity !== null;
      } else {
        const dx = me.x - spec.position.x;
        const dy = me.y - spec.position.y;
        const dz = me.z - spec.position.z;
        wanted = spec.dimension === dimension && dx * dx + dy * dy + dz * dz <= spec.range * spec.range;
      }
      if (spec.fire) {
        this._keepFire(spec, wanted);
      } else if (spec.particle) {
        this._keepParticle(spec, spec.particle, wanted ? entity : null, wanted);
      }
    }
  }

  private _keepFire(spec: IRageFxKept, wanted: boolean): void {
    const handle = this._fires.get(spec.id);
    if (wanted && handle === undefined && spec.fire) {
      const p = spec.position;
      this._fires.set(spec.id, mp.game.fire.startScriptFire(p.x, p.y, p.z, spec.fire.maxChildren, spec.fire.gasFire));
    } else if (!wanted && handle !== undefined) {
      this._stop(spec.id);
    }
  }

  private _keepParticle(spec: IRageFxKept, fx: IRageFxParticle, entity: EntityMp | null, wanted: boolean): void {
    const live = this._live.get(spec.id);
    const entityHandle = entity ? Number(entity.handle) : 0;
    if (live && wanted && live.entityHandle === entityHandle && mp.game.graphics.doesParticleFxLoopedExist(live.handle))
      return;
    if (live) this._stop(spec.id);
    if (!wanted) return;
    if (!mp.game.streaming.hasNamedPtfxAssetLoaded(fx.asset)) {
      mp.game.streaming.requestNamedPtfxAsset(fx.asset);
      return;
    }
    useAsset(fx.asset);
    const handle = this._startLooped(spec, fx, entity);
    if (!handle) return;
    if (fx.color)
      mp.game.graphics.setParticleFxLoopedColour(handle, fx.color.r / 255, fx.color.g / 255, fx.color.b / 255, false);
    this._live.set(spec.id, { spec, handle, entityHandle });
  }

  private _startLooped(spec: IRageFxKept, fx: IRageFxParticle, entity: EntityMp | null): number {
    const target = spec.target;
    if (!target || !entity) {
      const p = spec.position;
      return mp.game.graphics.startParticleFxLoopedAtCoord(
        fx.name,
        p.x,
        p.y,
        p.z,
        0,
        0,
        0,
        fx.scale,
        false,
        false,
        false,
        false,
      );
    }
    const o = target.offset ?? { x: 0, y: 0, z: 0 };
    if (isPed(target) && typeof target.bone === "number") {
      return mp.game.graphics.startParticleFxLoopedOnPedBone(
        fx.name,
        entity.handle,
        o.x,
        o.y,
        o.z,
        0,
        0,
        0,
        target.bone,
        fx.scale,
        false,
        false,
        false,
      );
    }
    const bone = boneIndexOf(entity, target);
    if (bone >= 0) {
      return mp.game.graphics.startParticleFxLoopedOnEntityBone(
        fx.name,
        entity.handle,
        o.x,
        o.y,
        o.z,
        0,
        0,
        0,
        bone,
        fx.scale,
        false,
        false,
        false,
      );
    }
    return mp.game.graphics.startParticleFxLoopedOnEntity(
      fx.name,
      entity.handle,
      o.x,
      o.y,
      o.z,
      0,
      0,
      0,
      fx.scale,
      false,
      false,
      false,
    );
  }

  private _stop(id: number): void {
    const live = this._live.get(id);
    if (live) {
      this._live.delete(id);
      if (mp.game.graphics.doesParticleFxLoopedExist(live.handle))
        mp.game.graphics.stopParticleFxLooped(live.handle, false);
    }
    const fire = this._fires.get(id);
    if (fire !== undefined) {
      this._fires.delete(id);
      mp.game.fire.removeScriptFire(fire);
    }
  }

  private async _loadAsset(asset: string): Promise<boolean> {
    if (mp.game.streaming.hasNamedPtfxAssetLoaded(asset)) return true;
    mp.game.streaming.requestNamedPtfxAsset(asset);
    const until = Date.now() + ASSET_WAIT_MS;
    while (Date.now() < until) {
      await sleep(ASSET_POLL_MS);
      if (mp.game.streaming.hasNamedPtfxAssetLoaded(asset)) return true;
    }
    console.warn(`[rock-mod] world effects: ptfx asset "${asset}" did not load`);
    return false;
  }
}
