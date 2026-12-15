import {
  type IWorldEffect,
  type IWorldEffectTarget,
  type IWorldExplosionOptions,
  type IWorldFireOptions,
  type IWorldManager,
  type IWorldParticleOptions,
  type IWorldPoint,
  type IWorldTime,
} from "../common";
import type { WeatherTypeEnum } from "../../../shared/common/world";
import { RageWorldEffects } from "./RageWorldEffects";

export class RageWorldManager implements IWorldManager {
  private readonly _effects = new RageWorldEffects();

  public get time(): IWorldTime {
    return mp.world.time;
  }

  public get weather(): WeatherTypeEnum {
    return mp.world.weather as WeatherTypeEnum;
  }

  public setTimeHour(value: number): void {
    mp.world.time.hour = RageWorldManager._normalizeHours(value);
  }

  public setTimeMinute(value: number): void {
    mp.world.time.minute = RageWorldManager._normalizeMinutes(value);
  }

  public setTimeSecond(value: number): void {
    mp.world.time.second = RageWorldManager._normalizeSeconds(value);
  }

  public setTime(hour: number, minute = 0, second = 0): void {
    this.setTimeHour(hour);
    this.setTimeMinute(minute);
    this.setTimeSecond(second);
  }

  public setWeather(value: WeatherTypeEnum): void {
    mp.world.weather = value;
  }

  public playParticle(
    asset: string,
    name: string,
    at: IWorldPoint | IWorldEffectTarget,
    options?: IWorldParticleOptions,
  ): IWorldEffect | null {
    return this._effects.playParticle(asset, name, at, options);
  }

  public createFire(position: IWorldPoint, options?: IWorldFireOptions): IWorldEffect | null {
    return this._effects.createFire(position, options);
  }

  public createExplosion(position: IWorldPoint, type: number, options?: IWorldExplosionOptions): boolean {
    return this._effects.createExplosion(position, type, options);
  }

  private static _normalizeHours(hours: number): number {
    return ((hours % 24) + 24) % 24;
  }

  private static _normalizeMinutes(minutes: number): number {
    return ((minutes % 60) + 60) % 60;
  }

  private static _normalizeSeconds(seconds: number): number {
    return ((seconds % 60) + 60) % 60;
  }
}
