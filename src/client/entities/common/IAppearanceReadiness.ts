export type AppearanceStatus = "loading" | "ready" | "missing" | "error";

export interface IAppearanceState {
  /** Opaque connection-local token. Compare for equality after asynchronous work. */
  readonly revision: string;
  readonly status: AppearanceStatus;
}

/** Native client presentation of a streamed player or live local preview ped. */
export interface IAppearanceReadiness {
  /** Frozen snapshot of the requested look, independent of visibility and posed bones. */
  readonly getAppearanceState: () => IAppearanceState;
  /** Current snapshot and subsequent changes before render. Returns an idempotent disposer. */
  readonly observeAppearance: (callback: (this: void, state: IAppearanceState) => void) => () => void;
}
