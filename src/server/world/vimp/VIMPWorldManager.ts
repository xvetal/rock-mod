import {
  type IWorldEffect,
  type IWorldEffectTarget,
  type IWorldExplosionOptions,
  type IWorldFireOptions,
  type IWorldManager,
  type IWorldParticleOptions,
  type IWorldPoint,
  type IWorldTime,
  isWorldEffectTarget,
} from "../common";
import type { WeatherTypeEnum } from "../../../shared/common/world";
import { BaseObjectType } from "../../../shared/entities/IBaseObject";
import type { WorldEffectTarget as VimpEffectTarget } from "@vimp-mp/types/server";

/** Negative values count back, as in `setTime` (`-1` hour is 23). */
const wrap = (value: number, period: number): number => ((value % period) + period) % period;

type Compact<T> = { [K in keyof T as undefined extends T[K] ? never : K]: T[K] } & {
  [K in keyof T as undefined extends T[K] ? K : never]?: Exclude<T[K], undefined>;
};

/** VIMP options reject explicit `undefined`: absent keys take the platform defaults. */
function compact<T extends object>(value: T): Compact<T> {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as Compact<T>;
}

function point(value: IWorldPoint): IWorldPoint {
  return { x: value.x, y: value.y, z: value.z };
}

let noWorldEffectsWarned = false;

/** The missing flag is logged once per process: effects are called on every weld and blast. */
function supportsWorldEffects(call: string): boolean {
  if (vimp.supportsWorldEffects === true) return true;
  if (!noWorldEffectsWarned) {
    noWorldEffectsWarned = true;
    console.warn(
      `[rock-mod] world.${call}: this VIMP server has no world effects (vimp.supportsWorldEffects); all world effects are refused`,
    );
  }
  return false;
}

const REFUSAL_LOG_INTERVAL_MS = 10000;
const refusalLog = new Map<string, { at: number; skipped: number }>();

/** A refusal is usually a rate or count limit, so each call kind logs at most once per interval. */
function warnRefused(call: string, detail: string): void {
  const now = Date.now();
  const last = refusalLog.get(call);
  if (last && now - last.at < REFUSAL_LOG_INTERVAL_MS) {
    last.skipped += 1;
    return;
  }
  const skipped = last && last.skipped > 0 ? ` (+${last.skipped} more refused since the previous warning)` : "";
  refusalLog.set(call, { at: now, skipped: 0 });
  console.warn(`[rock-mod] world.${call}${detail}: refused; reason in the VIMP server log${skipped}`);
}

function toVimpEntity(type: string, id: number): VimpEffectTarget["entity"] | null {
  switch (type) {
    case BaseObjectType.Player:
      return vimp.players.getById(id);
    case BaseObjectType.Vehicle:
      return vimp.vehicles.getById(id);
    case BaseObjectType.Object:
      return vimp.objects.getById(id);
    case BaseObjectType.Ped:
      return vimp.peds.getById(id);
    default:
      return null;
  }
}

export class VIMPWorldManager implements IWorldManager {
  public constructor() {
    // The mod owns the clock, as on other platforms: stop the platform from advancing it.
    if ("msPerGameMinute" in vimp.world) vimp.world.msPerGameMinute = 0;
  }

  public get time(): IWorldTime {
    return vimp.world.time;
  }

  public get weather(): WeatherTypeEnum {
    return vimp.world.weather as WeatherTypeEnum;
  }

  public setTimeHour(value: number): void {
    vimp.world.hour = wrap(value, 24);
  }

  public setTimeMinute(value: number): void {
    vimp.world.minute = wrap(value, 60);
  }

  public setTimeSecond(value: number): void {
    vimp.world.second = wrap(value, 60);
  }

  /** One server update for the whole time (a split update would show a wrong hour in between). */
  public setTime(hour: number, minute = 0, second = 0): void {
    vimp.world.setTime(hour, minute, second);
  }

  public setWeather(value: WeatherTypeEnum): void {
    vimp.world.weather = value;
  }

  public playParticle(
    asset: string,
    name: string,
    at: IWorldPoint | IWorldEffectTarget,
    options: IWorldParticleOptions = {},
  ): IWorldEffect | null {
    if (!supportsWorldEffects("playParticle")) return null;
    let where: IWorldPoint | VimpEffectTarget;
    if (isWorldEffectTarget(at)) {
      const entity = toVimpEntity(at.entity.type, at.entity.id);
      if (!entity) {
        console.warn(
          `[rock-mod] world.playParticle ${asset}/${name}: ${at.entity.type} ${at.entity.id} does not exist`,
        );
        return null;
      }
      where = compact({ entity, bone: at.bone, offset: at.offset ? point(at.offset) : undefined });
    } else {
      where = point(at);
    }
    const effect = vimp.world.playParticle(
      asset,
      name,
      where,
      compact({
        dimension: options.dimension,
        scale: options.scale,
        looped: options.looped,
        durationMs: options.durationMs,
        color: options.color,
      }),
    );
    if (!effect) warnRefused("playParticle", ` ${asset}/${name}`);
    return effect;
  }

  public createFire(position: IWorldPoint, options: IWorldFireOptions = {}): IWorldEffect | null {
    if (!supportsWorldEffects("createFire")) return null;
    const fire = vimp.world.createFire(point(position), compact({ ...options }));
    if (!fire) warnRefused("createFire", "");
    return fire;
  }

  public createExplosion(position: IWorldPoint, type: number, options: IWorldExplosionOptions = {}): boolean {
    if (!supportsWorldEffects("createExplosion")) return false;
    const source = options.source ? vimp.players.getById(options.source.id) : null;
    const shown = vimp.world.createExplosion(
      point(position),
      type,
      compact({
        dimension: options.dimension,
        damageScale: options.damageScale,
        audible: options.audible,
        invisible: options.invisible,
        cameraShake: options.cameraShake,
        source,
      }),
    );
    if (!shown) warnRefused("createExplosion", ` type ${type}`);
    return shown;
  }
}
