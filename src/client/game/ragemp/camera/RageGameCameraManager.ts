import { type IGameCameraManager } from "@RockMod/client/game";

/** GET_GAMEPLAY_CAM_RELATIVE_PITCH has no typed wrapper in the RageMP typings. */
const GET_GAMEPLAY_CAM_RELATIVE_PITCH = "0x3A6867B4845BEDA2";

export class RageGameCameraManager implements IGameCameraManager {
  public screenFadeIn(duration: number): void {
    mp.game.cam.doScreenFadeIn(duration);
  }

  public screenFadeOut(duration: number): void {
    mp.game.cam.doScreenFadeOut(duration);
  }

  public setWorldRenderingEnabled(): never {
    throw new Error("[RAGE:MP] game.camera.setWorldRenderingEnabled is not supported");
  }

  public shakeGameplayCam(shakeName: string, intensity: number): void {
    mp.game.cam.shakeGameplayCam(shakeName, intensity);
  }

  public stopGameplayCamShaking(immediately: boolean): void {
    mp.game.cam.stopGameplayCamShaking(immediately);
  }

  public getGameplayCamRelativeHeading(): number {
    return mp.game.cam.getGameplayCamRelativeHeading();
  }

  public getGameplayCamRelativePitch(): number {
    return mp.game.invokeFloat(GET_GAMEPLAY_CAM_RELATIVE_PITCH);
  }

  public setGameplayCamRelativeHeading(heading: number): void {
    mp.game.cam.setGameplayCamRelativeHeading(heading);
  }

  public setGameplayCamRelativePitch(pitch: number, scalingFactor: number): void {
    mp.game.cam.setGameplayCamRelativePitch(pitch, scalingFactor);
  }

  public useHiDofThisFrame(): void {
    mp.game.cam.setUseHiDof();
  }
}
