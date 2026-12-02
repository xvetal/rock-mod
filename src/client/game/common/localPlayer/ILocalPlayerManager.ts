export interface ILocalPlayerManager {
  setRunSprintMultiplierFor(value: number): void;
  setSwimMultiplierFor(value: number): void;
  /** Animation speed of the local ped; the game resets it every frame. */
  setMoveRateOverride(value: number): void;
  /** Movement speed cap of the local ped (walk 1, run 2, sprint 3); reset every frame. */
  setMaxMoveBlendRatio(value: number): void;
  /** Gives back a share (0..1) of the sprint stamina pool. */
  restoreStamina(fraction: number): void;
  /** Sprint stamina already used, 0..100 (GET_PLAYER_SPRINT_STAMINA_REMAINING). */
  getSprintStaminaRemaining(): number;
  isFreeAiming(): boolean;
  setControl(enabled: boolean, flags?: number): void;
  setHealthRechargeMultiplier(value: number): void;
}
