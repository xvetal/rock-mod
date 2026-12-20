import { getUiTransport, type IUiTransport } from "rock-mod/ui";

const transport: IUiTransport | null = getUiTransport();
if (transport) {
  const listener = (data: unknown): boolean => typeof data === "number";
  // A standalone preview can inspect a listener's result. The native host ignores it.
  const page: IUiTransport<typeof listener> = transport;
  page.on("hud:update", listener);
  page.off("hud:update", listener);
  transport.emitClient("ui:ready", null);
  transport.emitClient("menu:select", 1, { active: true });

  // @ts-expect-error transport does not install engine globals
  window.rockSandboxUI;
  // @ts-expect-error direct events are not the RPC bridge
  transport.callClientRPC("request");
  // @ts-expect-error an event name must be a string
  transport.emitClient(1);
}
