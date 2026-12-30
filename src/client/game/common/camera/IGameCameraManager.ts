export interface IGameCameraManager {
  screenFadeIn(duration: number): void;
  screenFadeOut(duration: number): void;
  /** Draw the game world or only UI over black. RockSandbox only; independent of fades and controls. */
  setWorldRenderingEnabled(enabled: boolean): void;
  shakeGameplayCam(shakeName: string, intensity: number): void;
  stopGameplayCamShaking(immediately: boolean): void;
  /** Gameplay camera heading relative to the player ped, degrees. */
  getGameplayCamRelativeHeading(): number;
  getGameplayCamRelativePitch(): number;
  setGameplayCamRelativeHeading(heading: number): void;
  setGameplayCamRelativePitch(pitch: number, scalingFactor: number): void;
  /** Enables scripted camera DOF; the game resets it every frame. */
  useHiDofThisFrame(): void;
}
