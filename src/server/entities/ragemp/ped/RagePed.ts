import { type IRageEntityOptions, RageEntity } from "../entity/RageEntity";
import { type IPed, type IPlayer } from "../../common";
import { RockMod } from "../../../RockMod";

export interface IRagePedOptions extends IRageEntityOptions<PedMp> {}

export class RagePed extends RageEntity<PedMp> implements IPed {
  public get controller(): IPlayer | null {
    const mpController = this.mpEntity.controller as PlayerMp | null | undefined;
    if (!mpController) return null;
    return RockMod.instance.players.findByID(mpController.id);
  }

  // Ped health is not declared by the RAGE types; a missing value reads as `null`.
  public get health(): number | null {
    if (!this.isExists) return null;
    const value = (this.mpEntity as PedMp & { health?: unknown }).health;
    return typeof value === "number" ? value : null;
  }

  public constructor(options: IRagePedOptions) {
    super(options);
  }

  public setController(player: IPlayer | null): boolean {
    if (!this.isExists) return false;

    // Releasing the controller is not declared by RAGE types; report it as unsupported.
    if (player === null) return false;

    const mpPlayer = mp.players.at(player.id);
    if (!mpPlayer || !mp.players.exists(mpPlayer)) return false;

    this.mpEntity.controller = mpPlayer;
    return true;
  }

  public setHealth(value: number): void {
    if (!this.isExists) return;
    (this.mpEntity as PedMp & { health?: number }).health = value;
  }
}
