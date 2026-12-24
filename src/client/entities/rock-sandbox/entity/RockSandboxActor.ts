import { type RockSandboxAppearanceReadiness } from "@rock-sandbox/types/client";
import { RockSandboxEntity } from "./RockSandboxEntity";

/** Older hosts expose neither method. Do not advertise missing capabilities. */
export abstract class RockSandboxActor extends RockSandboxEntity {
  public readonly getAppearanceState?: RockSandboxAppearanceReadiness["getAppearanceState"];

  public readonly observeAppearance?: RockSandboxAppearanceReadiness["observeAppearance"];

  protected constructor(native: RockSandboxAppearanceReadiness) {
    super();
    if (native.getAppearanceState) this.getAppearanceState = native.getAppearanceState.bind(native);
    if (native.observeAppearance) this.observeAppearance = native.observeAppearance.bind(native);
  }
}
