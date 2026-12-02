import { type IWorldObjectCreateOptions, type IWorldObjectsManager } from "../worldObject";
import { type IVector3D } from "@shared/common/utils";
import { type IBlip } from "./IBlip";
import { type IHandleBlip } from "./IHandleBlip";

export interface IBlipCreateOptions extends IWorldObjectCreateOptions {
  alpha?: number;
  color?: number;
  drawDistance?: number;
  global?: boolean;
  name?: string;
  rotation?: number;
  scale?: number;
  shortRange?: boolean;
  sprite: number;
}

export interface IHandleBlipCreateOptions {
  color?: number;
  alpha?: number;
  shortRange?: boolean;
}

export interface IRadiusBlipCreateOptions extends IHandleBlipCreateOptions {
  position: IVector3D;
  radius: number;
}

/** Axis-aligned rectangle centred on position; rotation in degrees. */
export interface IAreaBlipCreateOptions extends IHandleBlipCreateOptions {
  position: IVector3D;
  width: number;
  height: number;
  rotation?: number;
}

/** Blip that follows a game entity by its handle. */
export interface IEntityBlipCreateOptions extends IHandleBlipCreateOptions {
  entityHandle: number;
  sprite?: number;
}

export interface IBlipsManager extends IWorldObjectsManager<IBlip> {
  create(options: IBlipCreateOptions): IBlip;
  createRadius(options: IRadiusBlipCreateOptions): IHandleBlip;
  createArea(options: IAreaBlipCreateOptions): IHandleBlip;
  createForEntity(options: IEntityBlipCreateOptions): IHandleBlip;
}
