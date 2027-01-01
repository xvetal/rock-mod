import { type IBrowserHandle } from "../../common/browser/IBrowserManager";
import { type RockSandboxBrowser } from "@rock-sandbox/types/client";

// The minimum supported host declarations predate Android HUD regions.
type NativeBrowser = RockSandboxBrowser & Pick<IBrowserHandle, "hudTouchEnabled" | "setHudTouchEnabled">;

export class RockSandboxBrowserHandle implements IBrowserHandle {
  public readonly setHudTouchEnabled?: (enabled: boolean) => void;

  public constructor(private readonly _nativeBrowser: NativeBrowser) {
    if (typeof _nativeBrowser.setHudTouchEnabled === "function") {
      this.setHudTouchEnabled = _nativeBrowser.setHudTouchEnabled.bind(_nativeBrowser);
    }
  }

  public get isAlive(): boolean {
    return this._nativeBrowser.isAlive;
  }

  public get hudTouchEnabled(): boolean | undefined {
    return this._nativeBrowser.hudTouchEnabled;
  }

  public execute(code: string): void {
    this._nativeBrowser.executeJavaScript(code);
  }

  public emit(eventName: string, ...args: unknown[]): void {
    this._nativeBrowser.emit(eventName, ...args);
  }

  public destroy(): void {
    this._nativeBrowser.destroy();
  }

  public setOrderId(orderId: number): void {
    this._nativeBrowser.setOrderId(orderId);
  }

  public setInputEnabled(enabled: boolean): void {
    this._nativeBrowser.setInputEnabled(enabled);
  }
}

const handles = new WeakMap<RockSandboxBrowser, RockSandboxBrowserHandle>();
export function wrapBrowser(browser: RockSandboxBrowser): RockSandboxBrowserHandle {
  let handle = handles.get(browser);
  if (!handle) {
    handle = new RockSandboxBrowserHandle(browser);
    handles.set(browser, handle);
  }
  return handle;
}
