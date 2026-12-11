import { type IWorldManager, type IWorldTime } from "../common";
import type { WeatherTypeEnum } from "../../../shared/common/world";

/** Negative values count back, as in `setTime` (`-1` hour is 23). */
const wrap = (value: number, period: number): number => ((value % period) + period) % period;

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
}
