/// <reference types="@vimp-mp/types/client" />

import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";
import { type IEntityOverlayBatch, type IEntityOverlayStyle } from "../../common/graphics/IEntityOverlay";

type Vec3 = { x: number; y: number; z: number };

/** Corner pairs of a box whose corner index bits are x|y<<1|z<<2. */
const BOX_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

const modelBounds = new Map<number, { min: Vec3; max: Vec3 }>();

function getModelBounds(model: number): { min: Vec3; max: Vec3 } {
  let bounds = modelBounds.get(model);
  if (!bounds) {
    const dims = vimp.natives.misc.getModelDimensions(model);
    bounds = { min: { ...dims.minimum }, max: { ...dims.maximum } };
    // An empty box means the model is not resident yet; ask again next frame.
    if (bounds.max.x - bounds.min.x > 0) modelBounds.set(model, bounds);
  }
  return bounds;
}

/**
 * The game has no silhouette pass reachable from scripts, so the contour is the entity's
 * oriented model bounding box drawn with world lines: one pixel thick, no blur.
 */
export class VIMPEntityOverlayBatch implements IEntityOverlayBatch {
  private _destroyed = false;

  public constructor(
    private readonly _style: IEntityOverlayStyle,
    private readonly _isPassEnabled: () => boolean,
  ) {}

  public addThisFrame(entity: IBaseObject): void {
    if (this._destroyed || !this._isPassEnabled()) return;
    const handle = entity.handle;
    if (!handle || !vimp.natives.entity.doesEntityExist(handle)) return;

    const bounds = getModelBounds(vimp.natives.entity.getEntityModel(handle));
    const m = vimp.natives.entity.getEntityMatrix(handle);
    const corners: Vec3[] = [];
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? bounds.max.x : bounds.min.x;
      const y = i & 2 ? bounds.max.y : bounds.min.y;
      const z = i & 4 ? bounds.max.z : bounds.min.z;
      corners.push({
        x: m.position.x + m.rightvector.x * x + m.forwardvector.x * y + m.upvector.x * z,
        y: m.position.y + m.rightvector.y * x + m.forwardvector.y * y + m.upvector.y * z,
        z: m.position.z + m.rightvector.z * x + m.forwardvector.z * y + m.upvector.z * z,
      });
    }

    const { r, g, b } = this._style.color;
    const a = this._style.color.a ?? 255;
    for (const [from, to] of BOX_EDGES) {
      const p = corners[from];
      const q = corners[to];
      if (!p || !q) continue;
      vimp.natives.graphics.drawLine(p.x, p.y, p.z, q.x, q.y, q.z, r, g, b, a);
    }
  }

  public destroy(): void {
    this._destroyed = true;
  }
}
