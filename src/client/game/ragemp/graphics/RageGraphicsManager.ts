import {
  type IEntityOverlayBatch,
  type IEntityOverlayStyle,
  type IGraphicsManager,
  type ILoopedParticleFxAtCoordOptions,
  type IParticleFxAtCoordOptions,
  type IPolyVertex,
  type IRuntimeTextureResult,
  type IScreenTextOptions,
  type ISpriteOptions,
} from "@RockMod/client/game";
import { type IRGBA, type IVector3D, type IVector2D, Vector2D } from "@shared/index";
import { RageEntityOverlayBatch } from "./RageEntityOverlayBatch";
import { RageWorldEffectsApplier } from "./RageWorldEffectsApplier";

export class RageGraphicsManager implements IGraphicsManager {
  public readonly supportsRuntimeTextures = false;

  private _entityOverlayPassEnabled = false;

  public constructor() {
    new RageWorldEffectsApplier().register();
  }

  public drawSprite(textureDict: string, textureName: string, options: ISpriteOptions): void {
    const color = options.color;
    mp.game.graphics.drawSprite(
      textureDict,
      textureName,
      options.position.x,
      options.position.y,
      options.width,
      options.height,
      options.heading ?? 0,
      color?.r ?? 255,
      color?.g ?? 255,
      color?.b ?? 255,
      color?.a ?? 255,
      false,
    );
  }

  public setDrawOrigin(position: IVector3D): void {
    mp.game.graphics.setDrawOrigin(position.x, position.y, position.z, 0);
  }

  public clearDrawOrigin(): void {
    mp.game.graphics.clearDrawOrigin();
  }

  public createRuntimeTexture(): IRuntimeTextureResult {
    throw new Error("[RageGraphicsManager] runtime textures from PNG are not supported");
  }

  public drawText(text: string, position: IVector2D, options?: IScreenTextOptions): void {
    const arrayColor: RGBA = options?.color
      ? [options.color.r, options.color.g, options.color.b, options.color.a ?? 255]
      : [255, 255, 255, 255];

    mp.game.graphics.drawText(text, [position.x, position.y], {
      font: options?.font ?? 0,
      color: arrayColor,
      scale: options?.scale ?? [0.3, 0.3],
      outline: options?.outline ?? true,
      centre: options?.centre ?? false,
    });
  }

  public world3dToScreen2d(position: IVector3D): IVector2D | null {
    const { x, y, z } = position;
    const result = mp.game.graphics.world3dToScreen2d(new mp.Vector3(x, y, z));

    if (!result) {
      return null;
    }

    return new Vector2D(result.x, result.y);
  }

  public startScreenEffect(effectName: string, duration: number, looped: boolean): void {
    mp.game.graphics.startScreenEffect(effectName, duration, looped);
  }

  public stopScreenEffect(effectName: string): void {
    mp.game.graphics.stopScreenEffect(effectName);
  }

  public isScreenEffectActive(effectName: string): boolean {
    return Boolean(mp.game.graphics.animpostfxIsRunning(effectName));
  }

  public drawPoly(a: IPolyVertex, b: IPolyVertex, c: IPolyVertex, color: IRGBA): void {
    mp.game.graphics.drawPoly(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, color.r, color.g, color.b, color.a ?? 255);
  }

  public setTimecycleModifier(modifierName: string): void {
    mp.game.graphics.setTimecycleModifier(modifierName);
  }

  public setTimecycleModifierStrength(strength: number): void {
    mp.game.graphics.setTimecycleModifierStrength(strength);
  }

  public clearTimecycleModifier(): void {
    mp.game.graphics.clearTimecycleModifier();
  }

  public setPtfxAssetNextCall(assetName: string): void {
    mp.game.graphics.setPtfxAssetNextCall(assetName);
  }

  public startParticleFxNonLoopedAtCoord(options: IParticleFxAtCoordOptions): boolean {
    return Boolean(
      mp.game.graphics.startParticleFxNonLoopedAtCoord(
        options.effectName,
        options.position.x,
        options.position.y,
        options.position.z,
        options.rotation.x,
        options.rotation.y,
        options.rotation.z,
        options.scale,
        options.xAxis,
        options.yAxis,
        options.zAxis,
      ),
    );
  }

  public startParticleFxLoopedAtCoord(options: ILoopedParticleFxAtCoordOptions): number {
    return mp.game.graphics.startParticleFxLoopedAtCoord(
      options.effectName,
      options.position.x,
      options.position.y,
      options.position.z,
      options.rotation.x,
      options.rotation.y,
      options.rotation.z,
      options.scale,
      options.xAxis,
      options.yAxis,
      options.zAxis,
      options.p11,
    );
  }

  public stopParticleFxLooped(handle: number, p1: boolean): void {
    mp.game.graphics.stopParticleFxLooped(handle, p1);
  }

  public getSafeZoneSize(): number {
    return mp.game.graphics.getSafeZoneSize();
  }

  public getActiveScreenResolution(): IVector2D {
    const result = mp.game.graphics.getActiveScreenResolution();
    return new Vector2D(result.x, result.y);
  }

  public createEntityOverlayBatch(style: IEntityOverlayStyle): IEntityOverlayBatch {
    return new RageEntityOverlayBatch(style, () => this._entityOverlayPassEnabled);
  }

  public setEntityOverlayPassEnabled(enabled: boolean): void {
    mp.game.graphics.setEntityOverlayPassEnabled(enabled);
    this._entityOverlayPassEnabled = enabled;
  }
}
