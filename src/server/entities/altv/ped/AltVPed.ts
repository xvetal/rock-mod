import { AltVEntity, type IAltVEntityOptions } from "../entity/AltVEntity";
import Ped = AltVServer.Ped;
import { type IPed, type IPlayer } from "../../common";
import { RockMod } from "../../../RockMod";

export interface IAltVPedOptions extends IAltVEntityOptions<Ped> {}

export class AltVPed extends AltVEntity<Ped> implements IPed {
  public get controller(): IPlayer | null {
    const owner = this.mpEntity.netOwner;
    return owner ? RockMod.instance.players.findByID(owner.id) : null;
  }

  public get health(): number | null {
    return this.mpEntity.health;
  }

  public constructor(options: IAltVPedOptions) {
    super(options);
  }

  public setController(player: IPlayer | null): boolean {
    if (player === null) {
      this.mpEntity.resetNetOwner();
      return true;
    }

    const mpPlayer = AltVServer.Player.getByID(player.id);
    if (!mpPlayer) return false;

    this.mpEntity.setNetOwner(mpPlayer);
    return true;
  }

  public setHealth(value: number): void {
    this.mpEntity.health = value;
  }
}
