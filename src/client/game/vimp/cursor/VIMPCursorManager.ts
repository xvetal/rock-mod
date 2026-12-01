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
    // No cursor setter in the VIMP API; the game native takes 0..1 screen coordinates.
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
