import { type Browser as VimpBrowser } from "@vimp-mp/types/client";
import { type IBrowserHandle, type IBrowserManager } from "../../common/browser/IBrowserManager";

/** VIMP drops a browser command whose serialized frame exceeds 256 KiB (`MAX_MESSAGE_BYTES` of the CEF IPC). */
const IPC_MESSAGE_LIMIT_BYTES = 256 * 1024;
/** Frame overhead around the code: `{"t":"ej","id":N,"c":"…"}` plus the chunk wrapper. */
const IPC_FRAME_RESERVE_BYTES = 1024;
/** Each code unit costs at most 7 bytes after `JSON.stringify` and the IPC escaping, so a chunk always fits. */
const CHUNK_CODE_UNITS = 32 * 1024;
const MAX_BYTES_PER_CODE_UNIT = 7;

let nextChunkedScriptId = 0;

/** UTF-8 size of `code` after the IPC string escaping (quotes, backslashes and control characters). */
function ipcEscapedBytes(code: string): number {
  let bytes = 0;
  for (let i = 0; i < code.length; i++) {
    const unit = code.charCodeAt(i);
    if (unit === 0x22 || unit === 0x5c || unit === 0x0a || unit === 0x0d || unit === 0x09) bytes += 2;
    else if (unit < 0x20) bytes += 6;
    else if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else if (unit >= 0xd800 && unit <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Runs `code` in the page. Code above the IPC limit is sent in chunks that the page joins and evaluates
 * globally, so large UI payloads arrive instead of throwing a RangeError.
 */
function executeInBrowser(browser: VimpBrowser, code: string): void {
  const budget = IPC_MESSAGE_LIMIT_BYTES - IPC_FRAME_RESERVE_BYTES;
  if (code.length * MAX_BYTES_PER_CODE_UNIT <= budget) {
    browser.executeJavaScript(code);
    return;
  }
  const size = ipcEscapedBytes(code);
  if (size <= budget) {
    browser.executeJavaScript(code);
    return;
  }

  const key = JSON.stringify(`rm${nextChunkedScriptId++}`);
  let chunks = 0;
  for (let start = 0; start < code.length; ) {
    let end = Math.min(start + CHUNK_CODE_UNITS, code.length);
    const last = code.charCodeAt(end - 1);
    if (end < code.length && last >= 0xd800 && last <= 0xdbff) end--;
    const piece = JSON.stringify(code.slice(start, end));
    browser.executeJavaScript(
      `var __rmJs=window.__rmJsChunks=window.__rmJsChunks||{};__rmJs[${key}]=(__rmJs[${key}]||"")+${piece};`,
    );
    start = end;
    chunks++;
  }
  browser.executeJavaScript(`(function(){var b=window.__rmJsChunks,c=b[${key}];delete b[${key}];(0,eval)(c);})();`);
  console.warn(`[VIMPBrowserManager] executeJavaScript: ${size} bytes over the IPC limit, sent in ${chunks} chunks.`);
}

class VIMPBrowserHandle implements IBrowserHandle {
  private _browser: VimpBrowser | null;

  public constructor(url: string) {
    this._browser = vimp.browsers.create(url);
  }

  public get isAlive(): boolean {
    return this._browser !== null;
  }

  public destroy(): void {
    if (!this._browser) {
      return;
    }

    this._browser.destroy();
    this._browser = null;
  }

  // Platform builds without browser input control refuse loudly rather than leave input on.
  public setInputEnabled(enabled: boolean): void {
    if (!this._browser) {
      return;
    }
    const setter = (this._browser as { setInputEnabled?: (enabled: boolean) => void }).setInputEnabled;
    if (typeof setter !== "function") {
      throw new Error("VIMPBrowserHandle.setInputEnabled: this platform build cannot gate browser input");
    }
    setter.call(this._browser, enabled);
  }

  public execute(code: string): void {
    if (!this._browser) {
      return;
    }

    executeInBrowser(this._browser, code);
  }

  public setOrderId(orderId: number): void {
    if (!this._browser) {
      return;
    }

    this._browser.setOrderId(orderId);
  }
}

/**
 * Реализация `IBrowserManager` поверх нативного VIMP browser API.
 *
 * VIMP предоставляет полноценное CEF-управление через `vimp.browsers` —
 * это прямое соответствие RageMP'шному `mp.browsers`. Маппинг:
 *  - `create(url)` → `vimp.browsers.create(url)` → возвращает `Browser` с
 *    числовым `id`, который мы храним для последующих `execute`/`destroy`.
 *  - `execute(code)` → `Browser.executeJavaScript(code)`.
 *  - `destroy()` → `Browser.destroy()`.
 *
 * Геймод-консьюмер (`BrowserService` → один логический браузер на гейм-mod)
 * управляет только одним инстансом одновременно, поэтому держим ссылку
 * на единственный созданный браузер.
 */
export class VIMPBrowserManager implements IBrowserManager {
  private _browser: IBrowserHandle | null = null;

  public create(url: string): void {
    this.destroy();
    this._browser = this.createInstance(url);
  }

  public createInstance(url: string): IBrowserHandle {
    return new VIMPBrowserHandle(url);
  }

  public destroy(): void {
    if (!this._browser) {
      return;
    }
    this._browser.destroy();
    this._browser = null;
  }

  public execute(code: string): void {
    if (!this._browser) {
      return;
    }
    this._browser.execute(code);
  }

  public executeAll(code: string): number {
    const browsers = vimp.browsers.all;
    for (const browser of browsers) executeInBrowser(browser, code);
    return browsers.length;
  }

  public pageToClientScript(eventName: string, argExpression: string): string {
    return `vimp.emitClient(${JSON.stringify(eventName)}, ${argExpression});`;
  }
}
