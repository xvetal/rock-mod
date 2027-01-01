/// <reference types="@vimp-mp/types/client" />

import { type IUiManager, type IRadarScreenBounds } from "../../common/ui/IUiManager";
import { gtaRadarScreenBounds } from "../../../internal/gtaRadarScreenBounds";
import { type IVector3D, Vector3D } from "@shared/common/utils";

export class VIMPUiManager implements IUiManager {
  public getRadarScreenBounds(expanded = false): IRadarScreenBounds {
    const safezone = vimp.natives.graphics.getSafeZoneSize();
    const { x, y } = vimp.natives.graphics.getActualScreenResolution();
    return gtaRadarScreenBounds(safezone, x, y, expanded);
  }

  public setBigmapActive(bigMap: boolean, fullMap: boolean): void {
    vimp.natives.hud.setBigmapActive(bigMap, fullMap);
  }

  public setRadarZoom(zoomLevel: number): void {
    vimp.natives.hud.setRadarZoom(zoomLevel);
  }

  public getStreetNameFromHashKey(hash: number): string {
    return vimp.natives.hud.getStreetNameFromHashKey(hash);
  }

  public getLabelText(labelName: string): string {
    if (!vimp.natives.hud.doesTextLabelExist(labelName)) {
      return labelName;
    }

    const text = vimp.natives.hud.getFilenameForAudioConversation(labelName);
    return text && text !== "NULL" ? text : labelName;
  }

  public hideHudComponentThisFrame(componentIndex: number): void {
    vimp.natives.hud.hideHudComponentThisFrame(componentIndex);
  }

  public displayRadar(display: boolean): void {
    vimp.natives.hud.displayRadar(display);
  }

  public setOverlayVisible(): never {
    throw new Error("[VIMP] game.ui.setOverlayVisible is not supported");
  }

  public setTouchButtonVisible(): never {
    throw new Error("[VIMP] game.ui.setTouchButtonVisible is not supported");
  }

  public setPauseMenuActive(toggle: boolean): void {
    vimp.natives.hud.setPauseMenuActive(toggle);
  }

  public isPauseMenuActive(): boolean {
    return vimp.natives.hud.isPauseMenuActive();
  }

  public setWaypoint(x: number, y: number): void {
    vimp.natives.hud.setNewWaypoint(x, y);
  }

  public deleteWaypoint(): void {
    vimp.natives.hud.setWaypointOff();
  }

  public getWaypointCoords(): IVector3D | null {
    if (!vimp.natives.hud.isWaypointActive()) return null;
    const blip = vimp.natives.hud.getFirstBlipInfoId(8);
    return vimp.natives.hud.doesBlipExist(blip) ? this.getBlipInfoIdCoord(blip) : null;
  }

  public getBlipInfoIdCoord(blip: number): IVector3D {
    const { x, y, z } = vimp.natives.hud.getBlipInfoIdCoord(blip);
    return new Vector3D(x, y, z);
  }
}
