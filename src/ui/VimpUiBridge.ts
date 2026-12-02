import { UiBridge, UiBridgeChannel } from "./UiBridge";

/** Part of the VIMP page API (`window.vimp`) used by the bridge. */
interface IVimpPageApi {
  emitClient(eventName: string, ...args: unknown[]): void;
}

function vimpPageApi(): IVimpPageApi {
  const { vimp } = globalThis as { vimp?: IVimpPageApi };
  if (!vimp) throw new Error("VIMP page API (vimp) is not available");
  return vimp;
}

/** VIMP: server events are relayed by the client script too, so the game client keeps one protocol. */
export class VimpUiBridge extends UiBridge {
  public override emitClientEvent(eventName: string, ...args: unknown[]): void {
    vimpPageApi().emitClient(UiBridgeChannel.ClientEvent, JSON.stringify({ eventName, args }));
  }

  public override emitServerEvent(eventName: string, ...args: unknown[]): void {
    vimpPageApi().emitClient(UiBridgeChannel.ServerEvent, JSON.stringify({ eventName, args }));
  }
}
