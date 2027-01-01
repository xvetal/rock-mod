import {
  type IUiManager,
  type IRadarScreenBounds,
  type RockSandboxOverlaySection,
  type RockSandboxTouchButton,
} from "../../common/ui/IUiManager";
import { type IVector3D, Vector3D } from "../../../../shared/common/utils";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";
import { getRockSandbox } from "../../../internal/getRockSandbox";

export class RockSandboxUiManager implements IUiManager {
  /** The sandbox reports the radar it actually presented, so `expanded` is not needed. */
  public getRadarScreenBounds(_expanded?: boolean): IRadarScreenBounds | null {
    return getRockSandbox().hud.getRadarScreenBounds();
  }

  public setBigmapActive(_bigMap: boolean, _fullMap: boolean): void {
    return rockSandboxNotImplemented("client", "RockSandboxUiManager.setBigmapActive");
  }

  public setRadarZoom(_zoomLevel: number): void {
    return rockSandboxNotImplemented("client", "RockSandboxUiManager.setRadarZoom");
  }

  public getStreetNameFromHashKey(_hash: number): string {
    return rockSandboxNotImplemented("client", "RockSandboxUiManager.getStreetNameFromHashKey");
  }

  public getLabelText(_labelName: string): string {
    return rockSandboxNotImplemented("client", "RockSandboxUiManager.getLabelText");
  }

  public hideHudComponentThisFrame(componentIndex: number): void {
    getRockSandbox().hud.hideComponentThisFrame(componentIndex);
  }

  public displayRadar(display: boolean): void {
    getRockSandbox().hud.setRadarVisible(display);
  }

  public setOverlayVisible(section: RockSandboxOverlaySection, visible: boolean): void {
    const ui = getRockSandbox()?.ui;
    if (!ui?.setOverlayVisible) return rockSandboxNotImplemented("client", "RockSandboxUiManager.setOverlayVisible");
    ui.setOverlayVisible(section, visible);
  }

  public setTouchButtonVisible(button: RockSandboxTouchButton, visible: boolean): void {
    const ui = getRockSandbox()?.ui as Partial<Pick<IUiManager, "setTouchButtonVisible">>;
    if (typeof ui?.setTouchButtonVisible !== "function") {
      return rockSandboxNotImplemented("client", "RockSandboxUiManager.setTouchButtonVisible");
    }
    ui.setTouchButtonVisible(button, visible);
  }

  public setPauseMenuActive(toggle: boolean): void {
    getRockSandbox().ui.setPauseMenuEnabled(toggle);
  }

  public isPauseMenuActive(): boolean {
    // The minimum supported host declarations predate the native menu snapshot.
    const ui = getRockSandbox().ui as { isPauseMenuOpen?: () => boolean };
    if (typeof ui?.isPauseMenuOpen !== "function") {
      return rockSandboxNotImplemented("client", "RockSandboxUiManager.isPauseMenuActive");
    }
    return ui.isPauseMenuOpen();
  }

  public setWaypoint(x: number, y: number): void {
    getRockSandbox().map.setWaypoint(x, -y);
  }

  public deleteWaypoint(): void {
    getRockSandbox().map.clearWaypoint();
  }

  public getWaypointCoords(): IVector3D | null {
    const point = getRockSandbox().map.getWaypoint();
    return point === null ? null : new Vector3D(point.x, -point.z, point.y);
  }

  public getBlipInfoIdCoord(_blip: number): IVector3D {
    return rockSandboxNotImplemented("client", "RockSandboxUiManager.getBlipInfoIdCoord");
  }
}
