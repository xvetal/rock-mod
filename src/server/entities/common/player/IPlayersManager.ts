import { type IEntitiesManager } from "../entity/IEntitiesManager";
import { type IPlayer } from "./IPlayer";

export interface IPlayersManager extends IEntitiesManager<IPlayer> {
  /** Player slot limit from the server config; `null` where the platform does not expose it. */
  readonly maxPlayers: number | null;
  getByName(name: string): IPlayer;
  findByName(name: string): IPlayer | null;
  getBySocialClub(socialClub: string): IPlayer;
  findBySocialClub(socialClub: string): IPlayer | null;
}
