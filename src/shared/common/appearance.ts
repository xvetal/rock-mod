// Structural contract for the offline export and the client. The pinned
// @rock-sandbox/types 0.9.0 predates the catalog; use its named type once released.
export interface IRockSandboxDrawable {
  /** Global drawable ID, not its position in the slot's list. */
  readonly id: number;
  readonly textureCount: number;
  readonly empty: boolean;
  readonly paletteCount: number;
  readonly tintableTextures?: readonly number[];
}

export interface IRockSandboxAppearanceCatalog {
  readonly format: 1;
  readonly version: string;
  readonly gameVersion: string;
  readonly packVersion: string | null;
  readonly profile: string | null;
  readonly models: Readonly<
    Record<
      string,
      {
        readonly components: readonly (readonly IRockSandboxDrawable[])[];
        readonly props: readonly (readonly IRockSandboxDrawable[])[];
        readonly blendHeads: readonly number[];
      }
    >
  >;
  readonly faceFeatureCount: number;
  readonly eyeColorCount: number;
  readonly palettes: Readonly<Record<"hair" | "makeup", readonly (readonly [number, number, number])[]>>;
  readonly overlays: readonly {
    readonly surface: "head" | "body";
    readonly defaultRamp: "hair" | "makeup";
    readonly items: readonly { readonly name: string; readonly kind: "tint" | "color" | "detail" }[];
  }[];
  readonly tattoos: Readonly<Record<string, Readonly<Record<string, string>>>>;
}
