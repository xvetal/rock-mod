import { type IRGBA } from "@shared/common/utils";
import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";

/** `contour` follows the model silhouette, `box` draws the model's oriented bounding box. */
export type EntityOverlayShape = "contour" | "box";

export interface IEntityOverlayStyle {
  color: IRGBA;
  /** Contour thickness; platforms that draw thin lines ignore it. */
  width: number;
  blurRadius: number;
  blurIntensity: number;
  /** Draw the contour over world geometry that hides the entity. */
  throughWalls: boolean;
  /** Default `contour`; a platform without a silhouette pass draws `box`, see `capabilities.graphics`. */
  shape?: EntityOverlayShape;
  /** Tint over the entity itself; `contour` only. */
  fill?: IRGBA | null;
}

/** Entities sharing one contour style; entities are added anew every frame. */
export interface IEntityOverlayBatch {
  addThisFrame(entity: IBaseObject): void;
  /** Replaces the style in place, without recreating the batch. */
  setStyle(style: IEntityOverlayStyle): void;
  destroy(): void;
}
