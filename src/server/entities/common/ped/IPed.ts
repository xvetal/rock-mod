import { type IEntity, type IEntityOptions } from "../entity";
import { type IPlayer } from "../player/IPlayer";

export interface IPedOptions extends IEntityOptions {}

export interface IPed extends IEntity {
  /** Client that runs this ped's physics and AI, or `null`. Always `null` without `capabilities.peds.controller`. */
  readonly controller: IPlayer | null;
  /** Hands the ped to `player`; `false` without `capabilities.peds.controller` or when the platform cannot release (`null`). */
  setController(player: IPlayer | null): boolean;
}
