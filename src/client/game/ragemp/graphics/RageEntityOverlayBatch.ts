import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";
import { type IEntityOverlayBatch, type IEntityOverlayStyle } from "../../common/graphics/IEntityOverlay";
import { reportUnsupportedOnce } from "../../../internal/reportUnsupported";
import { EntityBoxDrawer, type IEntityBoxNatives } from "../../common/graphics/drawEntityBox";
import { type IRGBA } from "@shared/common/utils";

/** The engine reads colours as 0xRRGGBBAA. */
function toRgba({ r, g, b, a }: IRGBA): number {
  return (((r & 0xff) << 24) | ((g & 0xff) << 16) | ((b & 0xff) << 8) | ((a ?? 255) & 0xff)) >>> 0;
}

function toParams(style: IEntityOverlayStyle): EntityOverlayParams {
  return {
    enableDepth: !style.throughWalls,
    deleteWhenUnused: false,
    keepNonBlurred: true,
    processAttachments: false,
    fill: { enable: !!style.fill, color: style.fill ? toRgba(style.fill) : 0xffffffff },
    noise: { enable: false, size: 0, speed: 0, intensity: 0 },
    outline: {
      enable: true,
      color: toRgba(style.color),
      width: style.width,
      blurRadius: style.blurRadius,
      blurIntensity: style.blurIntensity,
    },
    wireframe: { enable: false },
  };
}

const boxNatives: IEntityBoxNatives = {
  getModelDimensions: (model) => mp.game.misc.getModelDimensions(model),
  getOffsetInWorld: (handle, x, y, z) => mp.game.entity.getOffsetFromInWorldCoords(handle, x, y, z),
  drawLine: (p, q, c) => mp.game.graphics.drawLine(p.x, p.y, p.z, q.x, q.y, q.z, c.r, c.g, c.b, c.a ?? 255),
};

const boxDrawer = new EntityBoxDrawer(boxNatives);

/** RAGE overlay pass batch for `contour`; `box` is drawn with world lines. */
export class RageEntityOverlayBatch implements IEntityOverlayBatch {
  private static _lastFrame = -1;

  private readonly _batch: EntityOverlayBatch;

  private _destroyed = false;

  public constructor(
    private _style: IEntityOverlayStyle,
    private readonly _isPassEnabled: () => boolean,
  ) {
    this._batch = mp.game.graphics.createEntityOverlayBatch(toParams(_style));
  }

  public addThisFrame(entity: IBaseObject): void {
    // Box outlines use drawLine, which bypasses the native overlay switch.
    if (this._destroyed || !this._isPassEnabled()) return;
    const mpEntity = (entity as unknown as { readonly mpEntity?: EntityMp }).mpEntity;
    if (!mpEntity) return;
    // Invisible or transparent entities get no overlay.
    if (
      mpEntity.handle &&
      (!mp.game.entity.isVisible(mpEntity.handle) || mp.game.entity.getAlpha(mpEntity.handle) <= 50)
    ) {
      return;
    }
    if (this._style.shape === "box") {
      if (mpEntity.handle) boxDrawer.draw(mpEntity.handle, mpEntity.model, this._style.color);
      return;
    }
    // The engine takes the entity object although its typings say number.
    const target = mpEntity as unknown as number;
    // The pass drops the first entity added in a frame, so it is added twice.
    const frame = mp.game.misc.getFrameCount();
    if (frame !== RageEntityOverlayBatch._lastFrame) {
      RageEntityOverlayBatch._lastFrame = frame;
      this._batch.addThisFrame(target);
    }
    this._batch.addThisFrame(target);
  }

  public setStyle(style: IEntityOverlayStyle): void {
    if (this._destroyed) return;
    this._style = style;
    this._batch.update(toParams(style));
  }

  public flash(): void {
    reportUnsupportedOnce("entityOverlay:flash", "RageEntityOverlayBatch.flash(): the overlay pass has no flash.");
  }

  public destroy(): void {
    if (this._destroyed) return;
    this._destroyed = true;
    this._batch.destroy();
  }
}
