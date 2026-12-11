import { type IEntitiesManager } from "../entity/IEntitiesManager";
import { type IPlayer } from "./IPlayer";
import { type IVector3D } from "../../../../shared/common/utils";

/** Address game clients connect to. */
export interface IServerConnectAddress {
  host: string;
  port: number;
}

/** A dev bot without a network client: a server ped that joins as a player. */
export interface IPedPlayerCreateOptions {
  /** Player id the ped answers to; must not repeat a real player id. */
  id: number;
  name: string;
  socialClub: string;
  serial: string;
  model: string;
  position: IVector3D;
  dimension: number;
}

export interface IPlayersManager extends IEntitiesManager<IPlayer> {
  /** Player slot limit from the server config; `null` where the platform does not expose it. */
  readonly maxPlayers: number | null;
  /** Address from the server config; `null` where the platform does not expose it. */
  readonly connectAddress: IServerConnectAddress | null;
  getByName(name: string): IPlayer;
  findByName(name: string): IPlayer | null;
  getBySocialClub(socialClub: string): IPlayer;
  findBySocialClub(socialClub: string): IPlayer | null;
  /** Joins a ped as a player through the usual connect events; throws where the platform cannot. */
  createPedPlayer(options: IPedPlayerCreateOptions): IPlayer;
  /** Drops a player made by `createPedPlayer` and its ped without quit events. */
  destroyPedPlayer(player: IPlayer): void;
  /**
   * Proximity voice range in metres. `null` restores the platform default range; where the platform has
   * no built-in proximity voice (RageMP links players in range on a timer) it turns proximity voice off.
   */
  setVoiceProximityRange(range: number | null): void;
}
