/// <reference types="@vimp-mp/types/client" />

import { type ICursorManager } from "@RockMod/client/game";
import { Vector2D } from "@shared/common/utils";

export class VIMPCursorManager implements ICursorManager {
  public show(_freezeControls: boolean, state: boolean): void {
    if (state) {
      vimp.cursor.show();
      return;
    }

    vimp.cursor.hide();
  }

  public getPosition(): Vector2D {
    const position = vimp.cursor.getPosition();
    return new Vector2D(position.x, position.y);
  }

  public setPosition(x: number, y: number): boolean {
    // VIMP has no cursor setter: the native moves only the game pad cursor, not the system
    // cursor that vimp.cursor.getPosition reports, so the move is not visible to callers yet.
    try {
      const { x: width, y: height } = vimp.natives.graphics.getActualScreenResolution();
      if (width <= 0 || height <= 0) {
        return false;
      }
      return vimp.natives.pad.setCursorPosition(x / width, y / height);
    } catch {
      return false;
    }
  }
}
