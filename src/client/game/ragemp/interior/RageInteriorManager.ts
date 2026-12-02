import { type IInteriorManager } from "@RockMod/client/game";
import { type IVector3D } from "@shared/common/utils";

export class RageInteriorManager implements IInteriorManager {
  public getInteriorAtCoords(position: Pick<IVector3D, "x" | "y" | "z">): number {
    return mp.game.interior.getAtCoords(position.x, position.y, position.z);
  }

  public isInteriorReady(interiorId: number): boolean {
    return Boolean(mp.game.interior.isReady(interiorId));
  }

  public pinInteriorInMemory(interiorId: number): void {
    mp.game.interior.pinInMemory(interiorId);
  }

  public unpinInterior(interiorId: number): void {
    mp.game.interior.unpin(interiorId);
  }

  public activateEntitySet(interiorId: number, entitySet: string): void {
    mp.game.interior.activateEntitySet(interiorId, entitySet);
  }

  public deactivateEntitySet(interiorId: number, entitySet: string): void {
    mp.game.interior.deactivateEntitySet(interiorId, entitySet);
  }

  public isEntitySetActive(interiorId: number, entitySet: string): boolean {
    return Boolean(mp.game.interior.isEntitySetActive(interiorId, entitySet));
  }

  public refreshInterior(interiorId: number): void {
    mp.game.interior.refresh(interiorId);
  }
}
