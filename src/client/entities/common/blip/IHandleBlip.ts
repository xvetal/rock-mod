/** Script-owned map blip living by its game handle (radius, area, entity); destroy removes it from the map. */
export interface IHandleBlip {
  get handle(): number;
  get isExists(): boolean;
  setColor(value: number): void;
  setAlpha(value: number): void;
  setFlashes(value: boolean): void;
  destroy(): void;
}
