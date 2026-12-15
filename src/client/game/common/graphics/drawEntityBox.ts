import { type IRGBA } from "@shared/common/utils";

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

/** Platform calls the box needs. */
export interface IEntityBoxNatives {
  getModelDimensions(model: number): { minimum: Vec3; maximum: Vec3 };
  /** World position of a point given in the entity's local space. */
  getOffsetInWorld(handle: number, x: number, y: number, z: number): Vec3;
  drawLine(from: Vec3, to: Vec3, color: IRGBA): void;
}

/** Model bounds per model hash; an empty box is not cached because the model is not resident yet. */
export class EntityBoxDrawer {
  private readonly _bounds = new Map<number, { min: Vec3; max: Vec3 }>();

  public constructor(private readonly _natives: IEntityBoxNatives) {}

  public draw(handle: number, model: number, color: IRGBA): void {
    const bounds = this._getBounds(model);
    if (bounds.max.x - bounds.min.x <= 0) return;
    const corners: Vec3[] = [];
    for (let i = 0; i < 8; i++) {
      corners.push(
        this._natives.getOffsetInWorld(
          handle,
          i & 1 ? bounds.max.x : bounds.min.x,
          i & 2 ? bounds.max.y : bounds.min.y,
          i & 4 ? bounds.max.z : bounds.min.z,
        ),
      );
    }
    for (const [from, to] of BOX_EDGES) {
      const p = corners[from];
      const q = corners[to];
      if (p && q) this._natives.drawLine(p, q, color);
    }
  }

  private _getBounds(model: number): { min: Vec3; max: Vec3 } {
    const cached = this._bounds.get(model);
    if (cached) return cached;
    const dims = this._natives.getModelDimensions(model);
    const bounds = { min: { ...dims.minimum }, max: { ...dims.maximum } };
    if (bounds.max.x - bounds.min.x > 0) this._bounds.set(model, bounds);
    return bounds;
  }
}
