import { type IEntitiesManager, type IEntityCreateOptions } from "../entity";
import { type IPed } from "./IPed";

export interface IPedCreateOptions extends IEntityCreateOptions {
  frozen: boolean;
  invincible?: boolean;
  placeOnGround?: boolean;
  /** Network ped simulated by a controller client (physics, tasks). Ignored without `capabilities.peds.dynamic`. */
  dynamic?: boolean;
}

export interface IPedsManager extends IEntitiesManager<IPed> {
  create(options: IPedCreateOptions): IPed;
}
