import { type RockSandboxOverlaySection } from "@rock-sandbox/types/client";
import { type IVector3D } from "@shared/common/utils";

export type { RockSandboxOverlaySection };

/** Native gameplay buttons, also available with pre-0.19 host declarations. */
export type RockSandboxTouchButton =
  | "all"
  | "voice"
  | "jump"
  | "sprint"
  | "freeLook"
  | "weapon"
  | "fire"
  | "secondaryFire"
  | "aim"
  | "reload"
  | "enterExit"
  | "nextSeat"
  | "gas"
  | "reverse"
  | "handbrake"
  | "ascend"
  | "descend";

export interface IRadarScreenBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface IUiManager {
  /** `expanded` gives the bigmap size (see setBigmapActive). */
  getRadarScreenBounds(expanded?: boolean): IRadarScreenBounds | null;
  setBigmapActive(bigMap: boolean, fullMap: boolean): void;
  setRadarZoom(zoomLevel: number): void;
  getStreetNameFromHashKey(hash: number): string;
  getLabelText(labelName: string): string;
  hideHudComponentThisFrame(componentIndex: number): void;
  displayRadar(display: boolean): void;
  /** Persistent Sandbox tools, independent of the HUD, pause menu and input. Throws on unsupported hosts. */
  setOverlayVisible(section: RockSandboxOverlaySection, visible: boolean): void;
  /** Hide or restore a native touch button and its hit target. Does not change pause permission. */
  setTouchButtonVisible(button: RockSandboxTouchButton, visible: boolean): void;
  setPauseMenuActive(toggle: boolean): void;
  /** Actual native menu state, including Sandbox settings, not permission to open it. */
  isPauseMenuActive(): boolean;
  setWaypoint(x: number, y: number): void;
  deleteWaypoint(): void;
  getWaypointCoords(): IVector3D | null;
  getBlipInfoIdCoord(blip: number): IVector3D;
}
