import { type IPedCreateOptions, type IPedsManager } from "../../common/ped/IPedsManager";
import type { PedExtras, Ped as VimpPed, Player as VimpPlayer } from "@vimp-mp/types/server";
import { VIMPEntitiesManager } from "../entity/VIMPEntitiesManager";
import { VIMPPed, vimpSupportsDynamicPeds } from "./VIMPPed";
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";

export interface IVIMPPedCreateOptions extends IPedCreateOptions {}

export class VIMPPedsManager extends VIMPEntitiesManager<VIMPPed> implements IPedsManager {
  public constructor() {
    super({
      baseObjectsType: "ped",
    });
    // Builds without dynamic peds never dispatch it; subscribing to an unknown event is harmless.
    vimp.on(
      "pedControllerChange",
      (vimpPed: VimpPed, controller: VimpPlayer | null, oldController: VimpPlayer | null) => {
        const ped = this.findByID(vimpPed.id);
        if (!ped) return;
        const players = RockMod.instance.players;
        RockMod.instance.net.events.emitInternal(
          ServerInternalEventName.PedControllerChange,
          ped,
          controller ? players.findByID(controller.id) : null,
          oldController ? players.findByID(oldController.id) : null,
        );
      },
    );
  }

  public create(options: IVIMPPedCreateOptions): VIMPPed {
    const {
      model,
      frozen,
      invincible = false,
      placeOnGround = false,
      dynamic = false,
      position,
      rotation,
      dimension,
    } = options;

    // VIMP grounds peds by default, which lifts them onto any floor above; RAGE keeps the given z.
    const extras: PedExtras & { dynamic?: boolean } = {
      dimension,
      frozen,
      invincible,
      placeOnGround,
    };
    if (dynamic && vimpSupportsDynamicPeds()) extras.dynamic = true;

    const vimpPed = vimp.peds.create(vimp.hash(model), position.x, position.y, position.z, rotation.z, extras);
    if (!vimpPed) {
      throw new Error("VIMPPedsManager.create: vimp.peds.create failed (server full?)");
    }

    const ped = new VIMPPed({
      vimpPed,
      onDestroy: (p): void => this.unregisterBaseObject(p),
    });
    this.registerBaseObject(ped);

    return ped;
  }
}
