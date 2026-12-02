import { type IVector3D } from "@shared/common/utils";

export interface IInteriorManager {
  /** Interior id at the point; 0 when the point is outside any loaded interior. */
  getInteriorAtCoords(position: Pick<IVector3D, "x" | "y" | "z">): number;
  isInteriorReady(interiorId: number): boolean;
  pinInteriorInMemory(interiorId: number): void;
  unpinInterior(interiorId: number): void;
  /** Entity set changes become visible after `refreshInterior`. */
  activateEntitySet(interiorId: number, entitySet: string): void;
  deactivateEntitySet(interiorId: number, entitySet: string): void;
  isEntitySetActive(interiorId: number, entitySet: string): boolean;
  refreshInterior(interiorId: number): void;
}
