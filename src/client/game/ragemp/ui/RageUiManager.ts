import { type IUiManager } from "@RockMod/client/game";
import { type IRadarScreenBounds } from "../../common/ui/IUiManager";
import { gtaRadarScreenBounds } from "../../../internal/gtaRadarScreenBounds";
import { type IVector3D, Vector3D } from "@shared/common/utils";

export class RageUiManager implements IUiManager {
  public getRadarScreenBounds(expanded = false): IRadarScreenBounds {
    const safezone = mp.game.graphics.getSafeZoneSize();
    const { x, y } = mp.game.graphics.getActiveScreenResolution();
    return gtaRadarScreenBounds(safezone, x, y, expanded);
  }

  public setBigmapActive(bigMap: boolean, fullMap: boolean): void {
    mp.game.ui.setBigmapActive(bigMap, fullMap);
  }

  public setRadarZoom(zoomLevel: number): void {
    mp.game.ui.setRadarZoom(zoomLevel);
  }

  public getStreetNameFromHashKey(hash: number): string {
    return mp.game.ui.getStreetNameFromHashKey(hash);
  }

  public getLabelText(labelName: string): string {
    return mp.game.ui.getLabelText(labelName);
  }

  public hideHudComponentThisFrame(componentIndex: number): void {
    mp.game.ui.hideHudComponentThisFrame(componentIndex);
  }

  public displayRadar(display: boolean): void {
    mp.game.ui.displayRadar(display);
  }

  public setOverlayVisible(): never {
    throw new Error("[RAGE:MP] game.ui.setOverlayVisible is not supported");
  }

  public setTouchButtonVisible(): never {
    throw new Error("[RAGE:MP] game.ui.setTouchButtonVisible is not supported");
  }

  public setPauseMenuActive(toggle: boolean): void {
    mp.game.ui.setPauseMenuActive(toggle);
  }

  public isPauseMenuActive(): boolean {
    return mp.game.ui.isPauseMenuActive();
  }

  public setWaypoint(x: number, y: number): void {
    mp.game.ui.setNewWaypoint(x, y);
  }

  public deleteWaypoint(): void {
    mp.game.ui.deleteWaypoint();
  }

  public getWaypointCoords(): IVector3D | null {
    if (!mp.game.ui.isWaypointActive()) return null;
    const blip = mp.game.ui.getFirstBlipInfoId(8);
    return mp.game.ui.doesBlipExist(blip) ? this.getBlipInfoIdCoord(blip) : null;
  }

  public getBlipInfoIdCoord(blip: number): IVector3D {
    const { x, y, z } = mp.game.ui.getBlipInfoIdCoord(blip);
    return new Vector3D(x, y, z);
  }
}
