/// <reference types="@vimp-mp/types/client" />

import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";
import { type IEntityOverlayBatch, type IEntityOverlayStyle } from "../../common/graphics/IEntityOverlay";
import { EntityBoxDrawer, type IEntityBoxNatives } from "../../common/graphics/drawEntityBox";

const boxNatives: IEntityBoxNatives = {
  getModelDimensions: (model) => vimp.natives.misc.getModelDimensions(model),
  getOffsetInWorld: (handle, x, y, z) => vimp.natives.entity.getOffsetFromEntityInWorldCoords(handle, x, y, z),
  drawLine: (p, q, c) => vimp.natives.graphics.drawLine(p.x, p.y, p.z, q.x, q.y, q.z, c.r, c.g, c.b, c.a ?? 255),
};

const boxDrawer = new EntityBoxDrawer(boxNatives);

/**
 * The game has no silhouette pass reachable from scripts, so every shape is drawn as the entity's
 * oriented model bounding box with world lines: one pixel thick, no blur, hidden behind geometry.
 */
export class VIMPEntityOverlayBatch implements IEntityOverlayBatch {
  private _destroyed = false;

  public constructor(
    private _style: IEntityOverlayStyle,
    private readonly _isPassEnabled: () => boolean,
  ) {}

  public addThisFrame(entity: IBaseObject): void {
    if (this._destroyed || !this._isPassEnabled()) return;
    const handle = entity.handle;
    if (!handle || !vimp.natives.entity.doesEntityExist(handle)) return;
    boxDrawer.draw(handle, vimp.natives.entity.getEntityModel(handle), this._style.color);
  }

  public setStyle(style: IEntityOverlayStyle): void {
    this._style = style;
  }

  public destroy(): void {
    this._destroyed = true;
  }
}
