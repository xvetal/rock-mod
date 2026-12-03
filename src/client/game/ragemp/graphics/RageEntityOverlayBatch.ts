import { type IBaseObject } from "../../../entities/common/baseObject/IBaseObject";
import { type IEntityOverlayBatch, type IEntityOverlayStyle } from "../../common/graphics/IEntityOverlay";

function toParams(style: IEntityOverlayStyle): EntityOverlayParams {
  const { r, g, b } = style.color;
  const a = style.color.a ?? 255;
  return {
    enableDepth: !style.throughWalls,
    deleteWhenUnused: false,
    keepNonBlurred: true,
    processAttachments: false,
    fill: { enable: false, color: 0xffffffff },
    noise: { enable: false, size: 0, speed: 0, intensity: 0 },
    // The engine reads colours as 0xRRGGBBAA.
    outline: {
      enable: true,
      color: (((r & 0xff) << 24) | ((g & 0xff) << 16) | ((b & 0xff) << 8) | (a & 0xff)) >>> 0,
      width: style.width,
      blurRadius: style.blurRadius,
      blurIntensity: style.blurIntensity,
    },
    wireframe: { enable: false },
  };
}

/** RAGE overlay pass batch; the runtime entity is passed to the engine as is. */
export class RageEntityOverlayBatch implements IEntityOverlayBatch {
  private static _lastFrame = -1;

  private readonly _batch: EntityOverlayBatch;

  public constructor(style: IEntityOverlayStyle) {
    this._batch = mp.game.graphics.createEntityOverlayBatch(toParams(style));
  }

  public addThisFrame(entity: IBaseObject): void {
    const mpEntity = (entity as unknown as { readonly mpEntity?: EntityMp }).mpEntity;
    if (!mpEntity) return;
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

  public destroy(): void {
    this._batch.destroy();
  }
}
