import {
  type IWorldEffect,
  type IWorldEffectTarget,
  type IWorldExplosionOptions,
  type IWorldFireOptions,
  type IWorldParticleOptions,
  type IWorldPoint,
  isWorldEffectTarget,
} from "../common";
import {
  RAGE_WORLD_EFFECTS_EVENTS,
  type IRageFxExplosion,
  type IRageFxKept,
  type IRageFxOneShot,
  type IRageFxParticle,
  type IRageFxTarget,
} from "../../../shared/internal/worldEffectsMeta";
import { rageDimensions } from "../../entities/ragemp/worldObject/RageDimensions";

const DEFAULT_STREAM_RANGE = 300;
// Same limits as the VIMP server, so a mod behaves alike on both platforms.
const MAX_LOOPED_PARTICLES = 128;
const MAX_FIRES = 64;
const MAX_DURATION_MS = 24 * 60 * 60 * 1000;
const NAME_PATTERN = /^[\x20-\x7e]{1,64}$/;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function point(value: IWorldPoint): IWorldPoint {
  return { x: value.x, y: value.y, z: value.z };
}

class RageKeptEffect implements IWorldEffect {
  private _exists = true;

  public constructor(
    public readonly spec: IRageFxKept,
    private readonly _onDestroy: (effect: RageKeptEffect) => void,
  ) {}

  public get isExists(): boolean {
    return this._exists;
  }

  public destroy(): boolean {
    if (!this._exists) return false;
    this._exists = false;
    this._onDestroy(this);
    return true;
  }
}

const GONE: IWorldEffect = { isExists: false, destroy: () => false };

/**
 * RAGE server has no world effects: one-shots go to the players near the point, kept effects
 * go to everyone and the client adapter plays them while the point or entity is in its stream.
 */
export class RageWorldEffects {
  private readonly _kept = new Map<number, RageKeptEffect>();

  private _nextId = 1;

  private readonly _range: number;

  public constructor() {
    const configured = Number(mp.config?.["stream-distance"]);
    this._range = Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_STREAM_RANGE;
    mp.events.add(RAGE_WORLD_EFFECTS_EVENTS.request, (player: PlayerMp) => {
      if (!mp.players.exists(player)) return;
      player.call(RAGE_WORLD_EFFECTS_EVENTS.keep, [[...this._kept.values()].map((effect) => effect.spec)]);
    });
    // Effects end with their entity, so a new entity with the same id never carries them.
    mp.events.add("entityDestroyed", (entity: EntityMp) => this._dropFor(entity.type as string, entity.id));
    mp.events.add("playerQuit", (player: PlayerMp) => this._dropFor("player", player.id));
  }

  public playParticle(
    asset: string,
    name: string,
    at: IWorldPoint | IWorldEffectTarget,
    options: IWorldParticleOptions = {},
  ): IWorldEffect | null {
    if (!NAME_PATTERN.test(asset) || !NAME_PATTERN.test(name)) {
      console.warn(`[rock-mod] world.playParticle: bad asset or effect name "${asset}/${name}"`);
      return null;
    }
    const placed = this._place(at, options.dimension);
    if (!placed) {
      console.warn(`[rock-mod] world.playParticle ${asset}/${name}: target entity does not exist`);
      return null;
    }
    const particle: IRageFxParticle = { asset, name, scale: clamp(options.scale ?? 1, 0.01, 100) };
    if (options.color) particle.color = { r: options.color.r, g: options.color.g, b: options.color.b };

    if (options.looped !== true) {
      const payload: IRageFxOneShot = { position: placed.position, particle };
      if (placed.target) payload.target = placed.target;
      this._callNear(placed.position, placed.dimension, RAGE_WORLD_EFFECTS_EVENTS.particle, payload);
      return GONE;
    }
    if (this._count((spec) => spec.particle !== undefined) >= MAX_LOOPED_PARTICLES) {
      console.warn(
        `[rock-mod] world.playParticle ${asset}/${name}: more than ${MAX_LOOPED_PARTICLES} looped particles`,
      );
      return null;
    }
    return this._keep({ ...placed, particle }, options.durationMs);
  }

  public createFire(position: IWorldPoint, options: IWorldFireOptions = {}): IWorldEffect | null {
    if (this._count((spec) => spec.fire !== undefined) >= MAX_FIRES) {
      console.warn(`[rock-mod] world.createFire: more than ${MAX_FIRES} fires`);
      return null;
    }
    const fire = { maxChildren: clamp(Math.trunc(options.maxChildren ?? 0), 0, 25), gasFire: options.gasFire === true };
    return this._keep({ position: point(position), dimension: options.dimension ?? 0, fire }, options.durationMs);
  }

  public createExplosion(position: IWorldPoint, type: number, options: IWorldExplosionOptions = {}): boolean {
    if (!Number.isInteger(type) || type < 0 || type > 82) {
      console.warn(`[rock-mod] world.createExplosion: unknown explosion type ${type}`);
      return false;
    }
    const payload: IRageFxExplosion = {
      position: point(position),
      type,
      damageScale: clamp(options.damageScale ?? 1, 0, 10),
      audible: options.audible !== false,
      invisible: options.invisible === true,
      cameraShake: clamp(options.cameraShake ?? 1, 0, 10),
    };
    this._callNear(payload.position, options.dimension ?? 0, RAGE_WORLD_EFFECTS_EVENTS.explosion, payload);
    return true;
  }

  private _place(
    at: IWorldPoint | IWorldEffectTarget,
    dimension: number | undefined,
  ): { position: IWorldPoint; dimension: number; target?: IRageFxTarget } | null {
    if (!isWorldEffectTarget(at)) return { position: point(at), dimension: dimension ?? 0 };
    const entity = at.entity;
    if (!entity.isExists) return null;
    const target: IRageFxTarget = { type: entity.type, remoteId: entity.id };
    if (at.bone !== undefined) target.bone = at.bone;
    if (at.offset) target.offset = point(at.offset);
    return { position: point(entity.position), dimension: entity.dimension, target };
  }

  private _keep(spec: Omit<IRageFxKept, "id" | "range">, durationMs: number | undefined): IWorldEffect {
    const full: IRageFxKept = { ...spec, id: this._nextId++, range: this._range };
    const effect = new RageKeptEffect(full, (gone) => {
      this._kept.delete(gone.spec.id);
      mp.players.call(RAGE_WORLD_EFFECTS_EVENTS.drop, [[gone.spec.id]]);
    });
    this._kept.set(full.id, effect);
    mp.players.call(RAGE_WORLD_EFFECTS_EVENTS.keep, [[full]]);
    if (durationMs !== undefined && Number.isFinite(durationMs)) {
      setTimeout(() => effect.destroy(), clamp(durationMs, 0, MAX_DURATION_MS));
    }
    return effect;
  }

  private _dropFor(type: string, id: number): void {
    for (const effect of [...this._kept.values()]) {
      const target = effect.spec.target;
      if (target && target.type === type && target.remoteId === id) effect.destroy();
    }
  }

  private _count(match: (spec: IRageFxKept) => boolean): number {
    let count = 0;
    for (const effect of this._kept.values()) if (match(effect.spec)) count++;
    return count;
  }

  /** Players are compared by the dimension the mod asked for, not the engine slot. */
  private _callNear(position: IWorldPoint, dimension: number, event: string, payload: unknown): void {
    const range2 = this._range * this._range;
    const receivers: PlayerMp[] = [];
    mp.players.forEach((player) => {
      if (rageDimensions.toLogical(player.dimension) !== dimension) return;
      const p = player.position;
      const dx = p.x - position.x;
      const dy = p.y - position.y;
      const dz = p.z - position.z;
      if (dx * dx + dy * dy + dz * dz <= range2) receivers.push(player);
    });
    if (receivers.length > 0) mp.players.call(receivers, event, [payload]);
  }
}
