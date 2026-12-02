import { type IWorldObject, type IWorldObjectOptions } from "../worldObject";
import { type IBlipColor, type IBlipSprite } from "@shared/entities";

export interface IBlipOptions extends IWorldObjectOptions {}

export interface IBlip extends IWorldObject {
  get name(): string;
  get sprite(): IBlipSprite;
  get color(): number;
  get alpha(): number;
  get global(): boolean;
  get shortRange(): boolean;
  /** Map label; on a server blip it is a local override kept across re-stream. */
  setName(value: string): void;
  setSprite(value: IBlipSprite): void;
  setColor(value: IBlipColor): void;
  setAlpha(value: number): void;
  setShowHeadingIndicator(value: boolean): void;
  setRotation(value: number): void;
  /** Shows or hides the GPS route to this blip; colour is a blip palette id. On foot the game draws it only with forced GPS. */
  setRoute(enabled: boolean, colour?: number): void;
}
