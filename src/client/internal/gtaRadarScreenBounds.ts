import { type IRadarScreenBounds } from "../game/common/ui/IUiManager";

/** The bigmap keeps the minimap's bottom-left anchor: resX/(2.52*aspect) x resY/2.3374 vs resX/(4*aspect) x resY/5.674. */
const BIGMAP_WIDTH_SCALE = 4 / 2.52;
const BIGMAP_HEIGHT_SCALE = 5.674 / 2.3374;

/** Established GTA radar layout, previously computed by the gamemod UI adapter. */
export function gtaRadarScreenBounds(
  safezone: number,
  width: number,
  height: number,
  expanded = false,
): IRadarScreenBounds {
  const radarWidth = height * (0.15 * (16 / 9)) * (expanded ? BIGMAP_WIDTH_SCALE : 1);
  const radarHeight = height * 0.188 * (expanded ? BIGMAP_HEIGHT_SCALE : 1);
  const xOffset = width * (1 - safezone) * 0.5;
  const yOffset = height * (1 - safezone) * 0.5;
  return { x: xOffset, y: height - yOffset - radarHeight, width: radarWidth, height: radarHeight };
}
