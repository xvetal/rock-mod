import { type IGuiManager } from "@RockMod/client/game";

// RAGE gives no completion signal; the file is written within this time.
const CAPTURE_DELAY_MS = 500;
const EXTENSIONS: Record<number, string> = { 0: "jpg", 1: "png", 2: "bmp" };

export class RageGuiManager implements IGuiManager {
  public async takeScreenshot(
    name: string,
    type: number,
    quality: number,
    compressionQuality: number,
  ): Promise<string> {
    const extension = EXTENSIONS[type];
    if (extension === undefined) {
      throw new Error(`[RageGuiManager] takeScreenshot("${name}"): unknown screenshot type ${type}`);
    }
    mp.gui.takeScreenshot(name, type, quality, compressionQuality);
    await new Promise<void>((resolve) => setTimeout(resolve, CAPTURE_DELAY_MS));
    return `http://screenshots/${name}.${extension}`;
  }
}
