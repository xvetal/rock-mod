import { type IRGBA } from "@shared/common/utils";
import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";

/** `contour` follows the model silhouette, `box` draws the model's oriented bounding box. */
export type EntityOverlayShape = "contour" | "box";

/** `rise` fills bottom to top of the entity on screen, `sweep` clockwise from 12 o'clock. */
export type EntityOverlayProgressMode = "rise" | "sweep";

/** Progress from `from` to `to` over `durationMs`, started when the style is applied. */
export interface IEntityOverlayProgressRamp {
  from: number;
  to: number;
  durationMs: number;
}

/**
 * Look of a batch. Entities of one batch share one contour. Widths are pixels at a
 * 1080-line frame; a capability flag in `capabilities.graphics.entityOverlay` tells
 * which optional fields the platform draws, the others are ignored.
 */
export interface IEntityOverlayStyle {
  color: IRGBA;
  /** Contour thickness. */
  width: number;
  blurRadius: number;
  blurIntensity: number;
  /** Draw the contour over world geometry that hides the entity. */
  throughWalls: boolean;
  /** Default `contour`; a platform without a silhouette pass draws `box`, see `capabilities.graphics`. */
  shape?: EntityOverlayShape;
  /** Tint over the entity itself; `contour` only. */
  fill?: IRGBA | null;
  /** Draw order between batches, higher on top (`layer`). */
  layer?: number;
  /** Second line: a 1 px band next to the silhouette and a band of `outerWidth` outside (`outerLine`). */
  outerColor?: IRGBA | null;
  outerWidth?: number;
  /** 0..1 or a ramp; the filled part is drawn with `progressColor` (`progress`). */
  progress?: number | IEntityOverlayProgressRamp | null;
  progressMode?: EntityOverlayProgressMode;
  progressColor?: IRGBA | null;
  /** Stripes over the part hidden by geometry, with `throughWalls` (`occludedPattern`). */
  occluded?: IEntityOverlayOccluded | null;
}

/** Diagonal stripes over the hidden part; spacing and line width in pixels at 1080 lines. */
export interface IEntityOverlayOccluded {
  pattern?: "hatch";
  color: IRGBA;
  spacing?: number;
  lineWidth?: number;
}

/** One-shot widening and tint of the contour (`flash`). */
export interface IEntityOverlayFlash {
  durationMs?: number;
  /** Extra width at the peak. */
  width?: number;
  color?: IRGBA;
}

/** Entities sharing one contour style; entities are added anew every frame. */
export interface IEntityOverlayBatch {
  /** Invisible or transparent entities are skipped, the box fallback included. */
  addThisFrame(entity: IBaseObject): void;
  /** Replaces the style in place, without recreating the batch; a progress ramp in it starts anew. */
  setStyle(style: IEntityOverlayStyle): void;
  /** Starts a flash now, timed by the platform; ignored where `capabilities…flash` is false. */
  flash(options?: IEntityOverlayFlash): void;
  destroy(): void;
}
