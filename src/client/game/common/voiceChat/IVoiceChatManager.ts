/** Proximity voice fades by distance on every platform; player voice volume scales it, never replaces it. */
export interface IVoiceChatManager {
  getMuted(): boolean;
  setMuted(value: boolean): void;
}
