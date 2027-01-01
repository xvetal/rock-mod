import { type IGameCameraManager } from "../../common/camera/IGameCameraManager";
import { getRockSandbox } from "../../../internal/getRockSandbox";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxGameCameraManager implements IGameCameraManager {
  public screenFadeIn(duration: number): void {
    getRockSandbox().screen.fadeIn(duration);
  }

  public screenFadeOut(duration: number): void {
    getRockSandbox().screen.fadeOut(duration);
  }

  public setWorldRenderingEnabled(enabled: boolean): void {
    // The minimum supported host declarations predate UI-only frames.
    const screen = getRockSandbox().screen as { setWorldRenderingEnabled?: (enabled: boolean) => void };
    if (typeof screen?.setWorldRenderingEnabled !== "function") {
      return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.setWorldRenderingEnabled");
    }
    screen.setWorldRenderingEnabled(enabled);
  }

  public shakeGameplayCam(_shakeName: string, _intensity: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.shakeGameplayCam");
  }

  public stopGameplayCamShaking(_immediately: boolean): void {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.stopGameplayCamShaking");
  }

  public getGameplayCamRelativeHeading(): number {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.getGameplayCamRelativeHeading");
  }

  public getGameplayCamRelativePitch(): number {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.getGameplayCamRelativePitch");
  }

  public setGameplayCamRelativeHeading(_heading: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.setGameplayCamRelativeHeading");
  }

  public setGameplayCamRelativePitch(_pitch: number, _scalingFactor: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.setGameplayCamRelativePitch");
  }

  public useHiDofThisFrame(): void {
    return rockSandboxNotImplemented("client", "RockSandboxGameCameraManager.useHiDofThisFrame");
  }
}
