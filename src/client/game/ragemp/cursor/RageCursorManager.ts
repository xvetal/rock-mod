import { type ICursorManager } from "@RockMod/client/game";
import { Vector2D } from "@shared/common/utils";

type WritableCursorPosition = { position: [number, number] };

export class RageCursorManager implements ICursorManager {
  public show(freezeControls: boolean, state: boolean): void {
    mp.gui.cursor.show(freezeControls, state);
  }

  public getPosition(): Vector2D {
    const [x, y] = mp.gui.cursor.position;
    return new Vector2D(x, y);
  }

  public setPosition(x: number, y: number): boolean {
    try {
      // The typings mark position as read-only, but the client accepts writes in pixels.
      (mp.gui.cursor as unknown as WritableCursorPosition).position = [Math.round(x), Math.round(y)];
      return true;
    } catch {
      return this._setPositionByNative(x, y);
    }
  }

  private _setPositionByNative(x: number, y: number): boolean {
    try {
      const { x: width, y: height } = mp.game.graphics.getActiveScreenResolution();
      if (width <= 0 || height <= 0) {
        return false;
      }
      return mp.game.pad.setCursorLocation(x / width, y / height);
    } catch {
      return false;
    }
  }
}
