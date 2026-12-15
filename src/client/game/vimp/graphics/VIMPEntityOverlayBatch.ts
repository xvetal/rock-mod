/// <reference types="@vimp-mp/types/client" />

import { type IRGBA } from "@shared/common/utils";
import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";
import {
  type IEntityOverlayBatch,
  type IEntityOverlayFlash,
  type IEntityOverlayOccluded,
  type IEntityOverlayProgressRamp,
  type IEntityOverlayStyle,
} from "../../common/graphics/IEntityOverlay";
import { EntityBoxDrawer, type IEntityBoxNatives } from "../../common/graphics/drawEntityBox";

interface IVimpOverlayStyle {
  color: IRGBA;
  width: number;
  fill: IRGBA | null;
  throughWalls: boolean;
  layer?: number;
  outerColor?: IRGBA | null;
  outerWidth?: number;
  progress?: number | IEntityOverlayProgressRamp;
  progressMode?: "rise" | "sweep";
  progressColor?: IRGBA | null;
  occluded?: IEntityOverlayOccluded;
}

/** Why the pass does not draw a handle; `hidden` (invisible or transparent) gets nothing at all. */
interface IVimpOverlayRejection {
  readonly handle: number;
  readonly reason: string;
}

interface IVimpOverlayBatch {
  setStyle(style: IVimpOverlayStyle): void;
  submit(handles: number[]): number[];
  rejections?(): IVimpOverlayRejection[];
  flash?(options?: IEntityOverlayFlash): void;
  destroy(): boolean;
}

interface IVimpOverlayFeatures {
  readonly contour: boolean;
  readonly throughWalls: boolean;
  readonly depthTest: boolean;
  readonly width: boolean;
  readonly fill: boolean;
  readonly peds: boolean;
  readonly layer?: boolean;
  readonly outerLine?: boolean;
  readonly progress?: boolean;
  readonly flash?: boolean;
  readonly occludedPattern?: boolean;
}

/** `vimp.entityOverlay` of clients with the silhouette pass; typed locally for older type packages. */
interface IVimpEntityOverlay {
  readonly available: boolean;
  readonly features: IVimpOverlayFeatures;
  createBatch(style: IVimpOverlayStyle): IVimpOverlayBatch;
}

/** The client's silhouette pass, if it can draw on this game build. */
export function getVimpEntityOverlay(): IVimpEntityOverlay | null {
  const overlay = (vimp as unknown as { entityOverlay?: IVimpEntityOverlay }).entityOverlay;
  return overlay && overlay.available ? overlay : null;
}

const boxNatives: IEntityBoxNatives = {
  getModelDimensions: (model) => vimp.natives.misc.getModelDimensions(model),
  getOffsetInWorld: (handle, x, y, z) => vimp.natives.entity.getOffsetFromEntityInWorldCoords(handle, x, y, z),
  drawLine: (p, q, c) => vimp.natives.graphics.drawLine(p.x, p.y, p.z, q.x, q.y, q.z, c.r, c.g, c.b, c.a ?? 255),
};

const boxDrawer = new EntityBoxDrawer(boxNatives);

function drawBox(handle: number, color: IRGBA): void {
  boxDrawer.draw(handle, vimp.natives.entity.getEntityModel(handle), color);
}

/** At or below this alpha an entity counts as hidden, as in the client's pass. */
const HIDDEN_ALPHA = 50;

/** Invisible or transparent entities get no overlay, not even the box. */
function isHidden(handle: number): boolean {
  const entity = vimp.natives.entity;
  return !entity.isEntityVisible(handle) || entity.getEntityAlpha(handle) <= HIDDEN_ALPHA;
}

function toVimpStyle(style: IEntityOverlayStyle): IVimpOverlayStyle {
  const out: IVimpOverlayStyle = {
    color: style.color,
    width: style.width,
    fill: style.fill ?? null,
    throughWalls: style.throughWalls,
    layer: style.layer ?? 0,
  };
  if (style.outerColor) {
    out.outerColor = style.outerColor;
    if (style.outerWidth !== undefined) out.outerWidth = style.outerWidth;
  }
  if (style.progress !== undefined && style.progress !== null) {
    out.progress = style.progress;
    out.progressMode = style.progressMode ?? "rise";
    if (style.progressColor) out.progressColor = style.progressColor;
  }
  if (style.occluded && style.throughWalls) out.occluded = style.occluded;
  return out;
}

/** Batches with handles waiting for the end-of-frame submit. */
const pending = new Set<VIMPEntityOverlayBatch>();
let flushRegistered = false;

/** One submit per batch per frame, after the render handlers that add entities. */
function ensureFlush(): void {
  if (flushRegistered) return;
  flushRegistered = true;
  vimp.on("render", () => {
    for (const batch of pending) batch.flush();
    pending.clear();
  });
}

/**
 * `contour` goes to the client's silhouette pass (`vimp.entityOverlay`): one submit per frame.
 * `box`, a client without the pass and entities the pass does not draw (no scene depth for a
 * visible-only batch, unreadable models, peds on clients without them) get the oriented model
 * bounding box drawn with world lines: one pixel thick, hidden behind geometry. Invisible or
 * transparent entities get nothing.
 */
export class VIMPEntityOverlayBatch implements IEntityOverlayBatch {
  private _destroyed = false;

  private _native: IVimpOverlayBatch | null = null;

  private _handles: number[] = [];

  public constructor(
    private _style: IEntityOverlayStyle,
    private readonly _isPassEnabled: () => boolean,
  ) {
    this._syncNative();
  }

  public addThisFrame(entity: IBaseObject): void {
    if (this._destroyed || !this._isPassEnabled()) return;
    const handle = entity.handle;
    if (!handle || !vimp.natives.entity.doesEntityExist(handle)) return;
    if (isHidden(handle)) return;
    if (!this._native) {
      drawBox(handle, this._style.color);
      return;
    }
    this._handles.push(handle);
    pending.add(this);
  }

  public setStyle(style: IEntityOverlayStyle): void {
    if (this._destroyed) return;
    this._style = style;
    this._syncNative();
  }

  public flash(options?: IEntityOverlayFlash): void {
    this._native?.flash?.(options);
  }

  public destroy(): void {
    this._destroyed = true;
    this._handles = [];
    pending.delete(this);
    this._native?.destroy();
    this._native = null;
  }

  /** Sends this frame's entities; the ones the pass does not draw get the box, hidden ones nothing. */
  public flush(): void {
    const handles = this._handles;
    this._handles = [];
    if (!this._native || handles.length === 0 || !this._isPassEnabled()) return;
    let rejected: number[];
    try {
      rejected = this._native.submit(handles);
      if (rejected.length > 0 && this._native.rejections) {
        rejected = this._native
          .rejections()
          .filter((r) => r.reason !== "hidden")
          .map((r) => r.handle);
      }
    } catch {
      // The client dropped the batch (session reset); this frame and the next ones get the box.
      this._native = null;
      rejected = handles;
    }
    for (const handle of rejected) {
      if (vimp.natives.entity.doesEntityExist(handle) && !isHidden(handle)) drawBox(handle, this._style.color);
    }
  }

  private _syncNative(): void {
    const overlay = this._style.shape === "box" ? null : getVimpEntityOverlay();
    if (!overlay) {
      this._native?.destroy();
      this._native = null;
      return;
    }
    if (this._native) {
      this._native.setStyle(toVimpStyle(this._style));
    } else {
      this._native = overlay.createBatch(toVimpStyle(this._style));
      ensureFlush();
    }
  }
}
