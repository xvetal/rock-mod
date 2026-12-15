import { type IWorldObject, type IWorldObjectOptions } from "../worldObject";
import { type IRGBA, type IVector3D } from "../../../../shared/common/utils";
import { type IMarkerType } from "../../../../shared";

export interface IMarkerOptions extends IWorldObjectOptions {
  type: IMarkerType;
  scale: number;
  color: IRGBA;
  rotation: IVector3D;
}

export interface IMarker extends IWorldObject {
  get markerType(): IMarkerType;
  get visible(): boolean;
  get scale(): number;
  get color(): IRGBA;
  get rotation(): IVector3D;
  setType(value: IMarkerType): void;
  setVisible(value: boolean): void;
  setScale(value: number): void;
  setColor(value: IRGBA): void;
  setRotation(value: IVector3D): void;
}
