import { type WeatherTypeEnum } from "../../../shared/common/world";
import { type IEntity } from "../../entities/common/entity/IEntity";
import { type IPlayer } from "../../entities/common/player/IPlayer";

export interface IWorldTime {
  hour: number;
  minute: number;
  second: number;
}

export interface IWorldPoint {
  x: number;
  y: number;
  z: number;
}

/** An entity a particle sits on; the entity's dimension is used. */
export interface IWorldEffectTarget {
  entity: IEntity;
  /** Ped bone id (`SKEL_*`) on players and peds, bone index on others, or a bone name. */
  bone?: number | string;
  offset?: IWorldPoint;
}

export interface IWorldParticleOptions {
  /** Dimension of an effect at a point. Defaults to 0. */
  dimension?: number;
  /** Size multiplier, 0.01-100. Defaults to 1. */
  scale?: number;
  /** Keeps playing (also for players who come later) until `destroy()` or `durationMs`. */
  looped?: boolean;
  /** Ends a looped effect after this many milliseconds. */
  durationMs?: number;
  color?: { r: number; g: number; b: number };
}

export interface IWorldFireOptions {
  dimension?: number;
  /** How many times the fire may spread locally, 0-25. Defaults to 0. */
  maxChildren?: number;
  gasFire?: boolean;
  durationMs?: number;
}

export interface IWorldExplosionOptions {
  dimension?: number;
  /** Damage multiplier, 0-10. Defaults to 1. */
  damageScale?: number;
  /** Defaults to `true`. */
  audible?: boolean;
  /** Hides the blast; it still damages and pushes. Defaults to `false`. */
  invisible?: boolean;
  /** Camera shake, 0-10. Defaults to 1. */
  cameraShake?: number;
  /** Player named as the attacker of the damage it causes (VIMP only). */
  source?: IPlayer | null;
}

/** A kept effect; a one-shot particle returns one that no longer exists. */
export interface IWorldEffect {
  readonly isExists: boolean;
  /** Removes the effect from every client; `false` if it no longer exists. */
  destroy(): boolean;
}

export interface IWorldManager {
  get time(): IWorldTime;
  get weather(): WeatherTypeEnum;
  setTimeHour(value: number): void;
  setTimeMinute(value: number): void;
  setTimeSecond(value: number): void;
  /** Sets the whole time at once; each part wraps on its own, negatives count back. */
  setTime(hour: number, minute?: number, second?: number): void;
  setWeather(value: WeatherTypeEnum): void;
  /**
   * Particle for every player streaming its point or entity in its dimension.
   * `null` when refused (platform limits, unknown entity); the reason is logged.
   */
  playParticle(
    asset: string,
    name: string,
    at: IWorldPoint | IWorldEffectTarget,
    options?: IWorldParticleOptions,
  ): IWorldEffect | null;
  /** Script fire kept for every player who streams its point; `null` when refused. */
  createFire(position: IWorldPoint, options?: IWorldFireOptions): IWorldEffect | null;
  /** One explosion (GTA `eExplosionTag`) for the players streaming its point; `false` when refused. */
  createExplosion(position: IWorldPoint, type: number, options?: IWorldExplosionOptions): boolean;
}

export function isWorldEffectTarget(at: IWorldPoint | IWorldEffectTarget): at is IWorldEffectTarget {
  return typeof (at as IWorldEffectTarget).entity === "object" && (at as IWorldEffectTarget).entity !== null;
}
