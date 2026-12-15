import { type INetManager } from "../../net/common/INetManager";
import {
  type IBlipsManager,
  type IColshapesManager,
  type IMarkersManager,
  type IObjectsManager,
  type IPedsManager,
  type IPlayersManager,
  type IVehiclesManager,
} from "../../entities";
import { type IUtilsManager } from "../../utils";
import { type IWorldManager } from "../../world";
import { type IServerCapabilities } from "../../capabilities/ICapabilities";
import { type IServerLifecycle } from "../../lifecycle";
import { type IServerCommands } from "../../commands";
import { type INativeAttachments } from "../../sync/ISyncManager";

export interface IManagersFactory {
  createNetManager(): INetManager;
  createBlipsManager(): IBlipsManager;
  createColshapesManager(): IColshapesManager;
  createMarkersManager(): IMarkersManager;
  createObjectsManager(): IObjectsManager;
  createPedsManager(): IPedsManager;
  createPlayersManager(net: INetManager): IPlayersManager;
  createUtilsManager(): IUtilsManager;
  createVehiclesManager(): IVehiclesManager;
  createWorldManager(): IWorldManager;
  createCapabilities(): IServerCapabilities;
  createLifecycle(): IServerLifecycle;
  createCommands(): IServerCommands;
  /** Platforms whose server attaches objects itself; others use the net data fallback. */
  createNativeAttachments?(): INativeAttachments;
}
