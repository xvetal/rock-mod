/// <reference types="@vimp-mp/types/client" />

import { type INametagsManager } from "../../common/nametags/INametagsManager";
import { UnsupportedCustomNametags } from "../../common/nametags/UnsupportedCustomNametags";

export class VIMPNametagsManager extends UnsupportedCustomNametags implements INametagsManager {
  protected readonly platform = "VIMP";

  public setEnabled(enabled: boolean): void {
    vimp.nametags.setEnabled(enabled);
  }
}
