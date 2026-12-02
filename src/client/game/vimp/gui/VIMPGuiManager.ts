/// <reference types="@vimp-mp/types/client" />

import { type IGuiManager } from "../../common/gui/IGuiManager";

export class VIMPGuiManager implements IGuiManager {
  // VIMP always saves a PNG of the next frame: type and quality have no counterpart, another image extension is dropped.
  public takeScreenshot(name: string): void {
    const fileName = name.replace(/\.(jpe?g|bmp)$/i, "");
    vimp.graphics.takeScreenshot(fileName).catch((error: unknown) => {
      console.error(`[VIMPGuiManager] takeScreenshot("${name}") failed:`, error);
    });
  }
}
