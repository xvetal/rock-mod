import { type IRGBA } from "@shared/common/utils";
import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";

export interface IEntityOverlayStyle {
  color: IRGBA;
  /** Contour thickness; platforms that draw thin lines ignore it. */
  width: number;
  blurRadius: number;
  blurIntensity: number;
  /** Draw the contour over world geometry that hides the entity. */
  throughWalls: boolean;
}

/** Entities sharing one contour style; entities are added anew every frame. */
export interface IEntityOverlayBatch {
  addThisFrame(entity: IBaseObject): void;
  destroy(): void;
}
