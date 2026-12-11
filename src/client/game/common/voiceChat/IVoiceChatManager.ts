export interface IVoiceChatManager {
  /** The platform fades proximity voice by distance itself; scripts must not write distance volume on top. */
  readonly platformProximityVolume: boolean;
  getMuted(): boolean;
  setMuted(value: boolean): void;
}
