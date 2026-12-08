import { AltVEntitiesManager } from "../entity/AltVEntitiesManager";
import { type AltVPlayer } from "./AltVPlayer";
import { type IPlayersManager, type IServerConnectAddress } from "../../common/player/IPlayersManager";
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

  public get connectAddress(): IServerConnectAddress | null {
    return null;
  }

  public createPedPlayer(): AltVPlayer {
    throw new Error("[rock-mod] alt:V: a ped cannot join as a player");
  }

  public destroyPedPlayer(): void {
    throw new Error("[rock-mod] alt:V: a ped cannot join as a player");
  }

  public setVoiceProximityRange(range: number | null): void {
    if (range !== null) throw new Error("[rock-mod] alt:V: proximity voice is not implemented");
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
