/// <reference types="@vimp-mp/types/client" />

import { type IInteriorManager } from "@RockMod/client/game";
import { type IVector3D } from "@shared/common/utils";

export class VIMPInteriorManager implements IInteriorManager {
  public getInteriorAtCoords(position: Pick<IVector3D, "x" | "y" | "z">): number {
    return vimp.natives.interior.getInteriorAtCoords(position.x, position.y, position.z);
  }

  public isInteriorReady(interiorId: number): boolean {
    return Boolean(vimp.natives.interior.isInteriorReady(interiorId));
  }

  public pinInteriorInMemory(interiorId: number): void {
    vimp.natives.interior.pinInteriorInMemory(interiorId);
  }

  public unpinInterior(interiorId: number): void {
    vimp.natives.interior.unpinInterior(interiorId);
  }

  public activateEntitySet(interiorId: number, entitySet: string): void {
    vimp.natives.interior.activateInteriorEntitySet(interiorId, entitySet);
  }

  public deactivateEntitySet(interiorId: number, entitySet: string): void {
    vimp.natives.interior.deactivateInteriorEntitySet(interiorId, entitySet);
  }

  public isEntitySetActive(interiorId: number, entitySet: string): boolean {
    return Boolean(vimp.natives.interior.isInteriorEntitySetActive(interiorId, entitySet));
  }

  public refreshInterior(interiorId: number): void {
    vimp.natives.interior.refreshInterior(interiorId);
  }
}
