import { type IWorldEffect, type IWorldManager, type IWorldTime } from "../common";
import { WeatherTypeEnum } from "../../../shared/common/world";

export class MockWorldManager implements IWorldManager {
  private readonly _time: IWorldTime;

  private _weather: WeatherTypeEnum;

  public constructor() {
    this._time = {
      hour: 12,
      minute: 0,
      second: 0,
    };
    this._weather = WeatherTypeEnum.CLEAR;
  }

  public get time(): IWorldTime {
    return this._time;
  }

  public get weather(): WeatherTypeEnum {
    return this._weather;
  }

  public setTimeHour(value: number): void {
    this._time.hour = MockWorldManager._normalizeHours(value);
  }

  public setTimeMinute(value: number): void {
    this._time.minute = MockWorldManager._normalizeMinutes(value);
  }

  public setTimeSecond(value: number): void {
    this._time.second = MockWorldManager._normalizeSeconds(value);
  }

  public setTime(hour: number, minute = 0, second = 0): void {
    this.setTimeHour(hour);
    this.setTimeMinute(minute);
    this.setTimeSecond(second);
  }

  public setWeather(value: WeatherTypeEnum): void {
    this._weather = value;
  }

  /** Kept effects (looped particles, fires) that were not destroyed, for tests. */
  public readonly effects = new Set<IWorldEffect>();

  public readonly explosions: { position: { x: number; y: number; z: number }; type: number }[] = [];

  public playParticle(_asset: string, _name: string, _at: unknown, options: { looped?: boolean } = {}): IWorldEffect {
    return options.looped === true ? this._keep() : { isExists: false, destroy: () => false };
  }

  public createFire(): IWorldEffect {
    return this._keep();
  }

  public createExplosion(position: { x: number; y: number; z: number }, type: number): boolean {
    this.explosions.push({ position: { x: position.x, y: position.y, z: position.z }, type });
    return true;
  }

  private _keep(): IWorldEffect {
    const effects = this.effects;
    const effect: IWorldEffect = {
      get isExists() {
        return effects.has(effect);
      },
      destroy: () => effects.delete(effect),
    };
    effects.add(effect);
    return effect;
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
