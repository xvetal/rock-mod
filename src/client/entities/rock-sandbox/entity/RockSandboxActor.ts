import { type RockSandboxActorAppearance } from "@rock-sandbox/types/client";
import { RockSandboxEntity } from "./RockSandboxEntity";

/** Expose only the capabilities supported by the native host. */
export abstract class RockSandboxActor extends RockSandboxEntity {
  public readonly getAppearanceState?: RockSandboxActorAppearance["getAppearanceState"];

  public readonly observeAppearance?: RockSandboxActorAppearance["observeAppearance"];

  public readonly clearHairColor?: RockSandboxActorAppearance["clearHairColor"];

  protected constructor(native: RockSandboxActorAppearance) {
    super();
    if (native.getAppearanceState) this.getAppearanceState = native.getAppearanceState.bind(native);
    if (native.observeAppearance) this.observeAppearance = native.observeAppearance.bind(native);
    if (typeof native.clearHairColor === "function") {
      this.clearHairColor = native.clearHairColor.bind(native);
    }
  }
}
