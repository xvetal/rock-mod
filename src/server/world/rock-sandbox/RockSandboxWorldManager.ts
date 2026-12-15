import { type IWorldEffect, type IWorldManager, type IWorldTime } from "../common/IWorldManager";
import { WeatherTypeEnum } from "../../../shared/common/world";
import { type RockSandboxWeatherPreset } from "@rock-sandbox/types/server";
import { getRockSandbox } from "../../internal/getRockSandbox";

const fromNative: Record<RockSandboxWeatherPreset, WeatherTypeEnum> = {
  clear: WeatherTypeEnum.CLEAR,
  cloudy: WeatherTypeEnum.CLOUDS,
  overcast: WeatherTypeEnum.OVERCAST,
};
const toNative = new Map<WeatherTypeEnum, RockSandboxWeatherPreset>([
  [WeatherTypeEnum.CLEAR, "clear"],
  [WeatherTypeEnum.CLOUDS, "cloudy"],
  [WeatherTypeEnum.OVERCAST, "overcast"],
]);

let noWorldEffectsWarned = false;

function warnNoWorldEffects(): void {
  if (noWorldEffectsWarned) return;
  noWorldEffectsWarned = true;
  console.warn("[rock-mod] world effects (particles, fires, explosions) are not available on this platform");
}

export class RockSandboxWorldManager implements IWorldManager {
  public get time(): IWorldTime {
    return getRockSandbox().world.time;
  }

  public get weather(): WeatherTypeEnum {
    return fromNative[getRockSandbox().world.weather];
  }

  public setTimeHour(value: number): void {
    getRockSandbox().world.setTimeHour(value);
  }

  public setTimeMinute(value: number): void {
    getRockSandbox().world.setTimeMinute(value);
  }

  public setTimeSecond(value: number): void {
    getRockSandbox().world.setTimeSecond(value);
  }

  public setTime(hour: number, minute = 0, second = 0): void {
    this.setTimeHour(hour);
    this.setTimeMinute(minute);
    this.setTimeSecond(second);
  }

  public setWeather(value: WeatherTypeEnum): void {
    getRockSandbox().world.setWeather(toNative.get(value) ?? (value as unknown as RockSandboxWeatherPreset));
  }

  // The sandbox has no GTA particles, fires or explosions.
  public playParticle(): IWorldEffect | null {
    warnNoWorldEffects();
    return null;
  }

  public createFire(): IWorldEffect | null {
    warnNoWorldEffects();
    return null;
  }

  public createExplosion(): boolean {
    warnNoWorldEffects();
    return false;
  }
}
