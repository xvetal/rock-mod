import { RageEntitiesManager } from "../entity/RageEntitiesManager";
import { RagePlayer } from "./RagePlayer";
import { RagePlayerControlSync } from "./RagePlayerControlSync";
import { RagePlayerScenarioSync } from "./RagePlayerScenarioSync";
import { RagePlayerPresentationSync } from "./RagePlayerPresentationSync";
import { RagePlayerCombatSync } from "./RagePlayerCombatSync";
import { RageVoiceProximitySync } from "./RageVoiceProximitySync";
import { type IPlayer, type IPlayersManager } from "../../common";

export class RagePlayersManager extends RageEntitiesManager<RagePlayer> implements IPlayersManager {
  public constructor() {
    super({
      baseObjectsType: "player",
    });
    new RagePlayerControlSync().register();
    new RagePlayerScenarioSync().register();
    new RagePlayerPresentationSync().register();
    new RagePlayerCombatSync().register();
    new RageVoiceProximitySync().register();
  }

  public getByName(name: string): RagePlayer {
    const player = this.findByName(name);

    if (!player) {
      throw new Error(`Player with name ${name} not found`);
    }

    return player;
  }

  public findByName(name: string): RagePlayer | null {
    for (const player of this.iterator.all()) {
      if (player.name === name) {
        return player;
      }
    }

    return null;
  }

  public findByRemoteId(remoteId: number): RagePlayer | null {
    const mpPlayer = mp.players.atRemoteId(remoteId);
    if (!mpPlayer) {
      return null;
    }
    return this.findByID(mpPlayer.id);
  }

  public getByRemoteId(remoteId: number): RagePlayer {
    const player = this.findByRemoteId(remoteId);
    if (!player) {
      throw new Error(`Player with remoteId ${remoteId} not found`);
    }
    return player;
  }

  public findLocalPlayer(): RagePlayer | null {
    this.syncWithMpPool();
    const local = mp.players.local;
    return local ? this.findByID(local.id) : null;
  }

  public getLocalPlayer(): IPlayer {
    const localPlayer = this.findLocalPlayer();
    if (!localPlayer) {
      throw new Error(`Local player with id ${mp.players.local?.id ?? "unknown"} not found`);
    }

    return localPlayer;
  }

  public syncWithMpPool(): void {
    for (const mpPlayer of mp.players.toArray()) {
      this.registerById(mpPlayer.id);
    }
  }

  public registerById(id: number): RagePlayer {
    const existingPlayer = this.findByID(id);
    if (existingPlayer) {
      return existingPlayer;
    }

    const mpPlayer = mp.players.at(id);

    mpPlayer.isExists = (): boolean => mp.players.exists(mpPlayer);
    const player = new RagePlayer({
      mpEntity: mpPlayer,
    });
    this.registerBaseObject(player);

    return player;
  }
}
