/// <reference types="@vimp-mp/types/client" />

import { type IGuiManager } from "../../common/gui/IGuiManager";

export class VIMPGuiManager implements IGuiManager {
  // VIMP always saves a PNG of the next frame: type and quality have no counterpart, another image extension is dropped.
  // The CEF helper serves the saved file at http://screenshots/<file>.
  public async takeScreenshot(name: string): Promise<string> {
    const fileName = name.replace(/\.(jpe?g|bmp)$/i, "");
    try {
      const file = await vimp.graphics.takeScreenshot(fileName);
      return `http://screenshots/${encodeURIComponent(file)}`;
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`[VIMPGuiManager] takeScreenshot("${name}") failed: ${reason}`);
    }
  }
}
