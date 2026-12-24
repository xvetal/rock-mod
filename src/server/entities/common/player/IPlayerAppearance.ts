export interface IHeadBlend {
  readonly shape: readonly [number, number, number];
  readonly skin: readonly [number, number, number];
  readonly shapeMix: number;
  readonly skinMix: number;
  readonly thirdMix: number;
}

export interface IHeadOverlay {
  readonly index: number;
  readonly opacity: number;
  readonly ramp: "none" | "hair" | "makeup";
  readonly colors: readonly [number, number];
}

export interface IClothingVariation {
  readonly drawable: number;
  readonly texture: number;
  readonly palette?: number;
}

/** Replaces the whole outfit. Only the registered model name is required. */
export interface IPlayerAppearanceInput {
  readonly model: string;
  readonly headBlend?: IHeadBlend | null;
  /** Exactly 20 numbers, each in -1..1. */
  readonly faceFeatures?: readonly number[];
  readonly eyeColor?: number | null;
  readonly hairColor?: { readonly primary: number; readonly highlight: number } | null;
  /** 13 overlay slots, 12 clothing components and 13 prop anchors; null selects the default. */
  readonly overlays?: readonly (IHeadOverlay | null)[];
  readonly clothes?: readonly (IClothingVariation | null)[];
  readonly props?: readonly (IClothingVariation | null)[];
  /** Up to 64 [collectionHash, overlayHash] pairs in drawing order. */
  readonly decorations?: readonly (readonly [number, number])[];
}

/** Detached snapshot, including the default values for omitted fields. */
export interface IPlayerAppearance extends Required<IPlayerAppearanceInput> {
  readonly clothes: readonly (Required<IClothingVariation> | null)[];
  readonly props: readonly (Required<IClothingVariation> | null)[];
}

export interface ICustomization {
  /** On RockSandbox true selects male freemode, false selects female freemode. */
  gender: boolean;
  shapeFirst: number;
  shapeSecond: number;
  shapeThird: number;
  skinFirst: number;
  skinSecond: number;
  skinThird: number;
  shapeMix: number;
  skinMix: number;
  thirdMix: number;
  eyeColor: number;
  hairColor: number;
  highlightColor: number;
  faceFeatures: readonly number[];
}

/** RockSandbox owns replication; other backends throw for unsupported operations. */
export interface IPlayerAppearanceCommands {
  getAppearance(): IPlayerAppearance;
  setAppearance(value: IPlayerAppearanceInput): void;
  /** Keep the model, restoring its default outfit. */
  resetAppearance(): void;
  setCustomization(data: ICustomization): void;
  setHeadBlendData(blend: IHeadBlend): void;
  setFaceFeature(index: number, value: number): void;
  setHeadOverlay(overlayID: number, index: number, opacity: number, firstColor: number, secondColor: number): void;
  setHeadOverlayColor(overlayID: number, ramp: number, firstColor: number, secondColor: number): void;
  setEyeColor(colorID: number): void;
  setProp(propID: number, drawableID: number, textureID: number): void;
  clearProp(propID: number): void;
  setClothes(componentID: number, drawableID: number, textureID: number, paletteID: number): void;
  setHairColor(colorID: number, highlightColorID: number): void;
  /** RockSandbox: set hairColor to null without changing any other outfit field. */
  readonly clearHairColor?: () => void;
  setDecoration(collection: string, overlay: string): void;
  removeDecoration(collection: string, overlay: string): void;
  clearDecorations(): void;
}
