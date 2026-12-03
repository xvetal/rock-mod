export interface IGuiManager {
  /**
   * Saves a screenshot and resolves with a URL a CEF page can load (`fetch`, `<img>`).
   * Rejects with the reason when the platform cannot capture or save the image.
   */
  takeScreenshot(name: string, type: number, quality: number, compressionQuality: number): Promise<string>;
}
