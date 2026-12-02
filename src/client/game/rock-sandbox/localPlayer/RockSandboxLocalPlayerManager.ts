import { type ILocalPlayerManager } from "../../common/localPlayer/ILocalPlayerManager";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxLocalPlayerManager implements ILocalPlayerManager {
  public setRunSprintMultiplierFor(_value: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setRunSprintMultiplierFor");
  }

  public setSwimMultiplierFor(_value: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setSwimMultiplierFor");
  }

  public setMoveRateOverride(_value: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setMoveRateOverride");
  }

  public setMaxMoveBlendRatio(_value: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setMaxMoveBlendRatio");
  }

  public restoreStamina(_fraction: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.restoreStamina");
  }

  public getSprintStaminaRemaining(): number {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.getSprintStaminaRemaining");
  }

  public isFreeAiming(): boolean {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.isFreeAiming");
  }

  public setControl(_enabled: boolean, _flags?: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setControl");
  }

  public setHealthRechargeMultiplier(_value: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxLocalPlayerManager.setHealthRechargeMultiplier");
  }
}
