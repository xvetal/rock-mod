import { type IUiBridgeOptions } from "./types";
import { UiBridge, UiBridgeChannel } from "./UiBridge";

/** Native RockSandbox UI host: delivers string/JSON messages only. */
interface IRockSandboxUiHost {
  emitClient(name: string, ...args: unknown[]): void;
}

type DispatchTarget = "client" | "server" | "rpc" | "hotkey";

interface IRockSandboxGlobals {
  rockSandboxUI?: IRockSandboxUiHost;
  __rockSandboxUiDispatch?: (document: string, target: DispatchTarget, ...args: unknown[]) => void;
}

/** RockSandbox: `{ eventName, args }` envelope plus a document id; the game drops messages of stale documents. */
export class RockSandboxUiBridge extends UiBridge {
  private readonly _host: IRockSandboxUiHost;

  private readonly _document = Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join("-");

  private _disposed = false;

  private readonly _hotkeyHandlers = new Set<(key: string) => void>();

  public constructor(options?: IUiBridgeOptions) {
    super(options);
    const page = globalThis as IRockSandboxGlobals;
    if (!page.rockSandboxUI) throw new Error("RockSandbox UI requires the native rockSandboxUI host");
    this._host = page.rockSandboxUI;

    page.__rockSandboxUiDispatch = (document, target, ...args): void => {
      if (document !== this._document || this._disposed) return;

      if (target === "hotkey") {
        const [key] = args;
        if (typeof key !== "string") throw new Error("Invalid native hotkey");
        for (const handler of [...this._hotkeyHandlers]) handler(key);
      } else if (target === "rpc") {
        const [id, result, error] = args;
        this.settleRpc(id as number | string, result, error);
      } else if (target === "client" || target === "server") {
        const [name, ...values] = args;
        this.deliver(target, name as string, values);
      }
    };

    globalThis.addEventListener("pagehide", this._retire);
    // The page itself sends `ui:ready` once the app is mounted.
    this._host.emitClient("gamemod:ui:document", this._document);
  }

  public override emitClientEvent(eventName: string, ...args: unknown[]): void {
    this._emit(UiBridgeChannel.ClientEvent, eventName, args);
  }

  public override emitServerEvent(eventName: string, ...args: unknown[]): void {
    this._emit(UiBridgeChannel.ServerEvent, eventName, args);
  }

  public override onHotkeyReleased(handler: (key: string) => void): () => void {
    if (this._disposed) throw new Error("RockSandbox UI document is closed");
    this._hotkeyHandlers.add(handler);
    return (): void => {
      this._hotkeyHandlers.delete(handler);
    };
  }

  private _emit(channel: string, eventName: string, args: unknown[]): void {
    if (this._disposed) throw new Error("RockSandbox UI document is closed");
    this._host.emitClient(channel, JSON.stringify({ eventName, args }), this._document);
  }

  private readonly _retire = (): void => {
    if (this._disposed) return;
    this._disposed = true;
    this._hotkeyHandlers.clear();
    this.close(new Error("RockSandbox UI document was retired"));
    globalThis.removeEventListener("pagehide", this._retire);
    this._host.emitClient("gamemod:ui:retired", this._document);
  };
}
