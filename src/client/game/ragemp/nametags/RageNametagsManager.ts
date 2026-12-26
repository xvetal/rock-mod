import { type INametagsManager } from "@RockMod/client/game";
import { UnsupportedCustomNametags } from "../../common/nametags/UnsupportedCustomNametags";

export class RageNametagsManager extends UnsupportedCustomNametags implements INametagsManager {
  protected readonly platform = "RAGE:MP";

  public setEnabled(enabled: boolean): void {
    mp.nametags.enabled = enabled;
  }
}
