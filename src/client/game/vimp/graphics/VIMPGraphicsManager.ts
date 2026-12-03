/// <reference types="@vimp-mp/types/client" />

import { type IEntityOverlayBatch, type IEntityOverlayStyle } from "../../common/graphics/IEntityOverlay";
import {
  type IGraphicsManager,
  type ILoopedParticleFxAtCoordOptions,
  type IParticleFxAtCoordOptions,
  type IPolyVertex,
  type IRuntimeTextureResult,
  type IScreenTextOptions,
  type ISpriteOptions,
} from "../../common/graphics/IGraphicsManager";
import { type IRGBA, type IVector2D, type IVector3D, Vector2D } from "@shared/common/utils";
import { VIMPEntityOverlayBatch } from "./VIMPEntityOverlayBatch";

// `vimp.textures` пока нет в опубликованных типах клиента.
interface IVimpRuntimeTextures {
  diagnose(): { engineReady: boolean };
  createTxd(name: string): unknown;
  createTextureFromPng(txd: string, name: string, png: Uint8Array): IRuntimeTextureResult;
}

function getVimpTextures(): IVimpRuntimeTextures | undefined {
  const { textures } = vimp as unknown as { textures?: IVimpRuntimeTextures };
  return typeof textures?.diagnose === "function" &&
    typeof textures.createTxd === "function" &&
    typeof textures.createTextureFromPng === "function"
    ? textures
    : undefined;
}

/**
 * Реализация `IGraphicsManager` под VIMP.
 *
 * RageMP даёт высокоуровневые обёртки `mp.game.graphics.drawText` /
 * `world3dToScreen2d` / etc. У VIMP таких помощников нет — есть только
 * сырые GTA V натив-биндинги в `vimp.natives.{hud,graphics}.*`. Этот класс
 * собирает их в эквивалент RageMP API.
 *
 * ### `drawText` — мульти-нативная цепочка
 *
 * Стандартная GTA V последовательность:
 *  1. `SET_TEXT_FONT/SCALE/COLOUR/OUTLINE/CENTRE` — стиль текста
 *  2. `BEGIN_TEXT_COMMAND_DISPLAY_TEXT('STRING')` — открыть text command
 *  3. `ADD_TEXT_COMPONENT_SUBSTRING_PLAYER_NAME(text)` — добавить содержимое
 *  4. `END_TEXT_COMMAND_DISPLAY_TEXT(x, y, 0)` — отрисовать
 *
 * **Hot path:** вызывается каждый render-tick из `HudController.onRender`
 * (ammo, nametags, etc). Все вызовы синхронны (V8-ops), общая стоимость —
 * единицы микросекунд на текст.
 *
 * **Ограничение длины:** `ADD_TEXT_COMPONENT_SUBSTRING_PLAYER_NAME` усекает
 * вход на 99 символов. Для типичных HUD-меток (ammo "30/120", имена игроков)
 * не критично; для длинных строк нужно разбивать на чанки последовательными
 * `ADD_*` вызовами. Сейчас не реализовано — добавим если понадобится.
 *
 * ### `world3dToScreen2d`
 *
 * `getScreenCoordFromWorldCoord` возвращает `{return, screenx, screeny}` —
 * `return=false` означает, что точка вне frustum'а; маппим в `null` для
 * совпадения с RageMP-семантикой.
 *
 * ### `getActiveScreenResolution`
 *
 * Маппится на `getActualScreenResolution` (GTA native `0x873C9F3104101DD3`),
 * который возвращает физическое разрешение рендера — то же, что RageMP'шный
 * `getActiveScreenResolution` (это один и тот же натив, переименованный по-
 * разному в разных биндингах).
 *
 * ### `startScreenEffect` / `stopScreenEffect`
 *
 * Маппятся на `animpostfxPlay` / `animpostfxStop` (`ANIMPOSTFX_PLAY`/`STOP`) —
 * это и есть GTA V натив для screen effect'ов (по-старому называвшийся
 * `START_SCREEN_EFFECT`).
 */
export class VIMPGraphicsManager implements IGraphicsManager {
  private _pendingNativeDraw = false;

  private _textureEngineReady?: boolean;

  private _entityOverlayPassEnabled = false;

  public get supportsRuntimeTextures(): boolean {
    const textures = getVimpTextures();
    if (!textures) return false;
    // VIMP resolves the engine once per process; its full diagnostic also enumerates textures.
    this._textureEngineReady ??= textures.diagnose().engineReady;
    return this._textureEngineReady;
  }

  public drawSprite(textureDict: string, textureName: string, options: ISpriteOptions): void {
    const color = options.color;
    vimp.natives.graphics.drawSprite(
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
      0,
    );
    this._pendingNativeDraw = true;
  }

  public setDrawOrigin(position: IVector3D): void {
    vimp.natives.graphics.setDrawOrigin(position.x, position.y, position.z, false);
    this._pendingNativeDraw = true;
  }

  public clearDrawOrigin(): void {
    vimp.natives.graphics.clearDrawOrigin();
    this._pendingNativeDraw = true;
  }

  public createRuntimeTexture(textureDict: string, textureName: string, png: Uint8Array): IRuntimeTextureResult {
    const textures = getVimpTextures();
    if (!textures) {
      throw new Error("[VIMPGraphicsManager] runtime textures are not supported by this client");
    }

    // VIMP claims an existing dictionary for the current script session.
    textures.createTxd(textureDict);
    const result = textures.createTextureFromPng(textureDict, textureName, png);
    return { created: result.created, width: result.width, height: result.height };
  }

  public drawText(text: string, position: IVector2D, options?: IScreenTextOptions): void {
    const font = options?.font ?? 0;
    const [scaleX, scaleY] = options?.scale ?? [0.3, 0.3];
    const r = options?.color?.r ?? 255;
    const g = options?.color?.g ?? 255;
    const b = options?.color?.b ?? 255;
    const a = options?.color?.a ?? 255;
    const outline = options?.outline ?? true;
    const centre = options?.centre ?? false;

    // drawText is immediate. A returning native flushes VIMP's queued sprite and origin calls first.
    if (this._pendingNativeDraw) {
      vimp.natives.misc.getFrameCount();
      this._pendingNativeDraw = false;
    }
    vimp.graphics.drawText(text, position.x, position.y, {
      font,
      scale: [scaleX, scaleY],
      color: [r, g, b, a],
      outline,
      centre,
    });
  }

  public world3dToScreen2d(position: IVector3D): IVector2D | null {
    const result = vimp.natives.graphics.getScreenCoordFromWorldCoord(position.x, position.y, position.z);
    if (!result.return) {
      // Точка вне frustum'а — RageMP в таком случае возвращает `null`.
      return null;
    }
    return new Vector2D(result.screenx, result.screeny);
  }

  public startScreenEffect(effectName: string, duration: number, looped: boolean): void {
    vimp.natives.graphics.animpostfxPlay(effectName, duration, looped);
  }

  public stopScreenEffect(effectName: string): void {
    vimp.natives.graphics.animpostfxStop(effectName);
  }

  public isScreenEffectActive(effectName: string): boolean {
    return Boolean(vimp.natives.graphics.animpostfxIsRunning(effectName));
  }

  public drawPoly(a: IPolyVertex, b: IPolyVertex, c: IPolyVertex, color: IRGBA): void {
    vimp.natives.graphics.drawPoly(
      a.x,
      a.y,
      a.z,
      b.x,
      b.y,
      b.z,
      c.x,
      c.y,
      c.z,
      color.r,
      color.g,
      color.b,
      color.a ?? 255,
    );
  }

  public setTimecycleModifier(modifierName: string): void {
    vimp.natives.graphics.setTimecycleModifier(modifierName);
  }

  public setTimecycleModifierStrength(strength: number): void {
    vimp.natives.graphics.setTimecycleModifierStrength(strength);
  }

  public clearTimecycleModifier(): void {
    vimp.natives.graphics.clearTimecycleModifier();
  }

  public setPtfxAssetNextCall(assetName: string): void {
    vimp.natives.graphics.useParticleFxAsset(assetName);
  }

  public startParticleFxNonLoopedAtCoord(options: IParticleFxAtCoordOptions): boolean {
    return vimp.natives.graphics.startParticleFxNonLoopedAtCoord(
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
    );
  }

  public startParticleFxLoopedAtCoord(options: ILoopedParticleFxAtCoordOptions): number {
    return vimp.natives.graphics.startParticleFxLoopedAtCoord(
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
    vimp.natives.graphics.stopParticleFxLooped(handle, p1);
  }

  public getSafeZoneSize(): number {
    return vimp.natives.graphics.getSafeZoneSize();
  }

  public getActiveScreenResolution(): IVector2D {
    // `getActualScreenResolution` (0x873C9F3104101DD3) === RageMP'шный
    // `getActiveScreenResolution` — это один и тот же native под разными
    // именами в разных биндингах.
    const result = vimp.natives.graphics.getActualScreenResolution();
    return new Vector2D(result.x, result.y);
  }

  public createEntityOverlayBatch(style: IEntityOverlayStyle): IEntityOverlayBatch {
    return new VIMPEntityOverlayBatch(style, () => this._entityOverlayPassEnabled);
  }

  public setEntityOverlayPassEnabled(enabled: boolean): void {
    this._entityOverlayPassEnabled = enabled;
  }
}
