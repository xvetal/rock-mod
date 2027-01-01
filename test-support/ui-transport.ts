import { getUiTransport, type IHudTouchRegion, type IUiTransport } from "rock-mod/ui";

const transport: IUiTransport | null = getUiTransport();
if (transport) {
  const listener = (data: unknown): boolean => typeof data === "number";
  // A standalone preview can inspect a listener's result. The native host ignores it.
  const page: IUiTransport<typeof listener> = transport;
  page.on("hud:update", listener);
  page.off("hud:update", listener);
  transport.emitClient("ui:ready", null);
  transport.emitClient("menu:select", 1, { active: true });

  const regions: readonly IHudTouchRegion[] = [document.body.getBoundingClientRect()];
  // @ts-expect-error HUD geometry is optional on non-Android hosts
  transport.setHudTouchRegions(regions);
  if (transport.setHudTouchRegions) {
    const queued: boolean = transport.setHudTouchRegions(regions);
    void queued;
    transport.setHudTouchRegions([]);
    // @ts-expect-error native geometry requires a height
    transport.setHudTouchRegions([{ x: 0, y: 0, width: 48 }]);
  }
  // @ts-expect-error the client controls the permission
  transport.setHudTouchEnabled(true);

  // @ts-expect-error transport does not install engine globals
  window.rockSandboxUI;
  // @ts-expect-error direct events are not the RPC bridge
  transport.callClientRPC("request");
  // @ts-expect-error an event name must be a string
  transport.emitClient(1);
}
