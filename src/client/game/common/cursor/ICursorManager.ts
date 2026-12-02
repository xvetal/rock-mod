import { type IVector2D } from "@shared/common/utils";

export interface ICursorManager {
  show(freezeControls: boolean, state: boolean): void;
  getPosition(): IVector2D;
  /** Best effort move to client-window pixels (same space as getPosition); false only when the request could not be issued.
   * On VIMP the system cursor does not move (no platform setter). */
  setPosition(x: number, y: number): boolean;
}
