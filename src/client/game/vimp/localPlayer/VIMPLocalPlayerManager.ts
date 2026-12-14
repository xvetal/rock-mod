/// <reference types="@vimp-mp/types/client" />

import { type ILocalPlayerManager } from "@RockMod/client/game";

export class VIMPLocalPlayerManager implements ILocalPlayerManager {
  public setRunSprintMultiplierFor(value: number): void {
    vimp.natives.player.setRunSprintMultiplierForPlayer(vimp.natives.player.playerId(), value);
  }

  public setSwimMultiplierFor(value: number): void {
    vimp.natives.player.setSwimMultiplierForPlayer(vimp.natives.player.playerId(), value);
  }

  public setMoveRateOverride(value: number): void {
    vimp.natives.ped.setPedMoveRateOverride(vimp.natives.player.playerPedId(), value);
  }

  public setMaxMoveBlendRatio(value: number): void {
    vimp.natives.ped.setPedMaxMoveBlendRatio(vimp.natives.player.playerPedId(), value);
  }

  public restoreStamina(fraction: number): void {
    vimp.natives.player.restorePlayerStamina(vimp.natives.player.playerId(), fraction);
  }

  public getSprintStaminaRemaining(): number {
    return vimp.natives.player.getPlayerSprintStaminaRemaining(vimp.natives.player.playerId());
  }

  public isFreeAiming(): boolean {
    return Boolean(vimp.natives.player.isPlayerFreeAiming(vimp.natives.player.playerId()));
  }

  public setControl(enabled: boolean, flags = 0): void {
    vimp.natives.player.setPlayerControl(vimp.natives.player.playerId(), enabled, flags);
  }

  public setHealthRechargeMultiplier(value: number): void {
    vimp.natives.player.setPlayerHealthRechargeMultiplier(vimp.natives.player.playerId(), value);
  }
}
