import { type IPedCreateOptions, type IPedsManager } from "../../common";
import { AltVEntitiesManager } from "../entity/AltVEntitiesManager";
import { AltVPed } from "./AltVPed";
import alt = AltVServer;
import { RockMod } from "../../../RockMod";
import { ServerInternalEventName } from "../../../net/common/events/types";

export interface IAltVPedCreateOptions extends IPedCreateOptions {}

export class AltVPedsManager extends AltVEntitiesManager<AltVPed> implements IPedsManager {
  public constructor() {
    super({
      baseObjectsType: "ped",
    });

    alt.on("netOwnerChange", (entity: alt.Entity, owner: alt.Player | null, oldOwner: alt.Player | null) => {
      if (!(entity instanceof alt.Ped)) return;
      const ped = this.findByID(entity.id);
      if (!ped) return;

      const players = RockMod.instance.players;
      RockMod.instance.net.events.emitInternal(
        ServerInternalEventName.PedControllerChange,
        ped,
        owner ? players.findByID(owner.id) : null,
        oldOwner ? players.findByID(oldOwner.id) : null,
      );
    });
  }

  public create(options: IAltVPedCreateOptions): AltVPed {
    const { model, frozen, invincible = false, position, dimension, rotation } = options;

    const mpEntity = new alt.Ped(model, position, rotation);
    mpEntity.dimension = dimension;
    mpEntity.frozen = frozen;
    (mpEntity as alt.Ped & { invincible: boolean }).invincible = invincible;

    const ped = new AltVPed({ mpEntity });
    this.registerBaseObject(ped);

    return ped;
  }
}
