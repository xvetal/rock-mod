import { AltVEntitiesManager } from "../entity/AltVEntitiesManager";
import { type AltVPlayer } from "./AltVPlayer";
import { type IPlayersManager } from "../../common/player/IPlayersManager";
import { toSlotLimit } from "../../common/player/toSlotLimit";

export class AltVPlayersManager extends AltVEntitiesManager<AltVPlayer> implements IPlayersManager {
  public constructor() {
    super({
      baseObjectsType: "player",
    });
  }

  public get maxPlayers(): number | null {
    return toSlotLimit(AltVServer.getServerConfig().players);
  }

  public getByName(name: string): AltVPlayer {
    const player = this.findByName(name);

    if (!player) {
      throw new Error(`Player with name ${name} not found`);
    }

    return player;
  }

  public findByName(name: string): AltVPlayer | null {
    for (const player of this.iterator.all()) {
      if (player.name === name) {
        return player;
      }
    }

    return null;
  }

  public getBySocialClub(socialClub: string): AltVPlayer {
    const player = this.findByName(socialClub);

    if (!player) {
      throw new Error(`Player with socialClub ${socialClub} not found`);
    }

    return player;
  }

  public findBySocialClub(socialClub: string): AltVPlayer | null {
    for (const player of this.iterator.all()) {
      if (player.socialClub === socialClub) {
        return player;
      }
    }

    return null;
  }
}
