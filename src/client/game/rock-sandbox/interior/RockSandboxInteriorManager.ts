import { type IInteriorManager } from "../../common/interior/IInteriorManager";
import { type IVector3D } from "../../../../shared/common/utils";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

export class RockSandboxInteriorManager implements IInteriorManager {
  public getInteriorAtCoords(_position: Pick<IVector3D, "x" | "y" | "z">): number {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.getInteriorAtCoords");
  }

  public isInteriorReady(_interiorId: number): boolean {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.isInteriorReady");
  }

  public pinInteriorInMemory(_interiorId: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.pinInteriorInMemory");
  }

  public unpinInterior(_interiorId: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.unpinInterior");
  }

  public activateEntitySet(_interiorId: number, _entitySet: string): void {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.activateEntitySet");
  }

  public deactivateEntitySet(_interiorId: number, _entitySet: string): void {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.deactivateEntitySet");
  }

  public isEntitySetActive(_interiorId: number, _entitySet: string): boolean {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.isEntitySetActive");
  }

  public refreshInterior(_interiorId: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxInteriorManager.refreshInterior");
  }
}
