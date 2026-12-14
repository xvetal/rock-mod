import { type IVector3D } from "@shared/common/utils";

export interface IStreamingManager {
  requestAnimationDictionary(dictionary: string): void;
  hasAnimationDictionaryLoaded(dictionary: string): boolean;
  /** Requests the dictionary and resolves `true` once loaded, `false` after `timeoutMs`. */
  loadAnimationDictionary(dictionary: string, timeoutMs?: number): Promise<boolean>;
  removeAnimationDictionary(dictionary: string): void;
  requestNamedPtfxAsset(assetName: string): void;
  hasNamedPtfxAssetLoaded(assetName: string): boolean;
  removeNamedPtfxAsset(assetName: string): void;
  isModelInCdimage(model: string): boolean;
  requestModel(modelHash: number): void;
  hasModelLoaded(modelHash: number): boolean;
  requestIpl(iplName: string): void;
  removeIpl(iplName: string): void;
  isIplActive(iplName: string): boolean;
  setFocusArea(position: IVector3D, offset: IVector3D): void;
  clearFocus(): void;
  setFocusEntity(entityHandle: number): void;
}
