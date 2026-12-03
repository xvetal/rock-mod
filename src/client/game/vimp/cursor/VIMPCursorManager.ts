/// <reference types="@vimp-mp/types/client" />

import { type ICursorManager } from "@RockMod/client/game";
import { Vector2D } from "@shared/common/utils";

export class VIMPCursorManager implements ICursorManager {
  // Platform builds without the freeze argument ignore it and always block game controls.
  public show(freezeControls: boolean, state: boolean): void {
    if (state) {
      (vimp.cursor.show as (freezeControls?: boolean) => void)(freezeControls);
      return;
    }

    vimp.cursor.hide();
  }

  public getPosition(): Vector2D {
    const position = vimp.cursor.getPosition();
    return new Vector2D(position.x, position.y);
  }

  /** Window pixels; VIMP refuses (false) while the script cursor is hidden or the game window is not in front. */
  public setPosition(x: number, y: number): boolean {
    return vimp.cursor.setPosition(x, y);
  }
}
