import { type IVector2D } from "@shared/common/utils";

export interface ICursorManager {
  show(freezeControls: boolean, state: boolean): void;
  getPosition(): IVector2D;
  /** Best effort move to client-window pixels (same space as getPosition); false only when the request could not be issued. */
  setPosition(x: number, y: number): boolean;
}
