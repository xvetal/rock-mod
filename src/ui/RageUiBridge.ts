import { UiBridge, UiBridgeChannel } from "./UiBridge";

/** Part of the RAGE:MP browser API used by the bridge. */
interface IRagePageApi {
  trigger(eventName: string, ...args: unknown[]): void;
}

function ragePageApi(): IRagePageApi {
  const { mp } = globalThis as { mp?: IRagePageApi };
  if (!mp) throw new Error("RAGE:MP page API (mp) is not available");
  return mp;
}

/** RAGE:MP: every message goes to the client script as a `{ eventName, args }` JSON envelope. */
export class RageUiBridge extends UiBridge {
  public override emitClientEvent(eventName: string, ...args: unknown[]): void {
    ragePageApi().trigger(UiBridgeChannel.ClientEvent, JSON.stringify({ eventName, args }));
  }

  public override emitServerEvent(eventName: string, ...args: unknown[]): void {
    ragePageApi().trigger(UiBridgeChannel.ServerEvent, JSON.stringify({ eventName, args }));
  }
}
