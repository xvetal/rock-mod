import { type ILocalPlayerManager } from "@RockMod/client/game";

export class RageLocalPlayerManager implements ILocalPlayerManager {
  public setRunSprintMultiplierFor(value: number): void {
    mp.game.player.setRunSprintMultiplierFor(value);
  }

  public setSwimMultiplierFor(value: number): void {
    mp.game.player.setSwimMultiplierFor(value);
  }

  public setMoveRateOverride(value: number): void {
    mp.game.ped.setMoveRateOverride(mp.players.local.handle, value);
  }

  public setMaxMoveBlendRatio(value: number): void {
    mp.game.ped.setMaxMoveBlendRatio(mp.players.local.handle, value);
  }

  public restoreStamina(fraction: number): void {
    mp.game.player.restoreStamina(fraction);
  }

  public getSprintStaminaRemaining(): number {
    return mp.game.player.getSprintStaminaRemaining();
  }

  public isFreeAiming(): boolean {
    return Boolean(mp.game.player.isFreeAiming());
  }

  public setControl(enabled: boolean, flags = 0): void {
    mp.game.player.setControl(enabled, flags);
  }

  public setHealthRechargeMultiplier(value: number): void {
    mp.game.player.setHealthRechargeMultiplier(value);
  }
}
