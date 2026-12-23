import { type RockSandboxPed, type RockSandboxPlayer } from "@rock-sandbox/types/client";
import { type IAppearanceReadiness } from "../../common/IAppearanceReadiness";
import { RockSandboxEntity } from "./RockSandboxEntity";

/** These methods postdate @rock-sandbox/types 0.9.0. Older hosts expose neither. */
export abstract class RockSandboxActor extends RockSandboxEntity {
  public readonly getAppearanceState?: IAppearanceReadiness["getAppearanceState"];

  public readonly observeAppearance?: IAppearanceReadiness["observeAppearance"];

  protected constructor(native: (RockSandboxPlayer | RockSandboxPed) & Partial<IAppearanceReadiness>) {
    super();
    if (native.getAppearanceState) this.getAppearanceState = native.getAppearanceState.bind(native);
    if (native.observeAppearance) this.observeAppearance = native.observeAppearance.bind(native);
  }
}
