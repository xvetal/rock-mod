/// <reference types="@vimp-mp/types/client" />

import { type IGameplayManager } from "@RockMod/client/game";
import { type IVector3D } from "@shared/common/utils";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";

export class VIMPGameplayManager implements IGameplayManager {
  /**
   * No-op on VIMP: the client re-applies the server death-fade flag every frame, so a local value
   * never sticks. The server keeps the fade off, so only a request to turn it on is reported.
   */
  public setFadeOutAfterDeath(toggle: boolean): void {
    if (!toggle) return;
    reportUnsupportedOnce(
      "gameplay:setFadeOutAfterDeath",
      `VIMPGameplayManager.setFadeOutAfterDeath(${toggle}): ignored, the death fade is set by the server on VIMP.`,
    );
  }

  public getGroundZFor3dCoord(position: IVector3D, ignoreWater: boolean, waterLevelCheck: boolean): number {
    const result = vimp.natives.misc.getGroundZFor3dCoord(
      position.x,
      position.y,
      position.z,
      ignoreWater,
      waterLevelCheck,
    );

    return result.groundz;
  }
}
