/// <reference types="@vimp-mp/types/client" />

import { type IGameCameraManager } from "@RockMod/client/game";

export class VIMPGameCameraManager implements IGameCameraManager {
  public screenFadeIn(duration: number): void {
    vimp.natives.cam.doScreenFadeIn(duration);
  }

  public screenFadeOut(duration: number): void {
    vimp.natives.cam.doScreenFadeOut(duration);
  }

  public setWorldRenderingEnabled(): never {
    throw new Error("[VIMP] game.camera.setWorldRenderingEnabled is not supported");
  }

  public shakeGameplayCam(shakeName: string, intensity: number): void {
    vimp.natives.cam.shakeGameplayCam(shakeName, intensity);
  }

  public stopGameplayCamShaking(immediately: boolean): void {
    vimp.natives.cam.stopGameplayCamShaking(immediately);
  }

  public getGameplayCamRelativeHeading(): number {
    return vimp.natives.cam.getGameplayCamRelativeHeading();
  }

  public getGameplayCamRelativePitch(): number {
    return vimp.natives.cam.getGameplayCamRelativePitch();
  }

  public setGameplayCamRelativeHeading(heading: number): void {
    vimp.natives.cam.setGameplayCamRelativeHeading(heading);
  }

  public setGameplayCamRelativePitch(pitch: number, scalingFactor: number): void {
    vimp.natives.cam.setGameplayCamRelativePitch(pitch, scalingFactor);
  }

  public useHiDofThisFrame(): void {
    vimp.natives.cam.setUseHiDof();
  }
}
