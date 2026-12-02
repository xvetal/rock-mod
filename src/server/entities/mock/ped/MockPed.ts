import { type IPed } from "../../common/ped/IPed";
import { type IPlayer } from "../../common/player/IPlayer";
import { MockEntity, type IMockEntityOptions } from "../entity/MockEntity";

export interface IMockPedOptions extends IMockEntityOptions {}

export class MockPed extends MockEntity implements IPed {
  private _health = 200;

  public get health(): number | null {
    return this._health;
  }

  public get controller(): IPlayer | null {
    return null;
  }

  public constructor(options: IMockPedOptions) {
    super(options);
  }

  public setController(_player: IPlayer | null): boolean {
    return false;
  }

  public setHealth(value: number): void {
    this._health = value;
  }
}
