import { PLAYER_SCENARIO_META } from "@shared/internal/entityPresentationMeta";

const TASK_START_SCENARIO_IN_PLACE = "0x142A02425FF02BD9";
const CLEAR_PED_TASKS_IMMEDIATELY = "0xAAA34F8A7CB32098";
const SET_CURRENT_PED_WEAPON = "0xADF692B254977C0C";
const WEAPON_UNARMED = 0xa2719263;
// A streamed-in ped may get its handle a few frames later.
const HANDLE_RETRY_MS = 100;
const HANDLE_RETRY_LIMIT = 30;

function isPlayer(entity: EntityMp | null | undefined): entity is PlayerMp {
  return !!entity && (entity.type as string) === "player";
}

function readScenario(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

/** Starts the server's synced scenario (`PLAYER_SCENARIO_META`) on every streamed player, late streamers included. */
export class RagePlayerScenarioSync {
  /** Ped handles this sync put into a scenario, so a stop clears only those. */
  private readonly _started = new Map<number, number>();

  public register(): void {
    mp.events.addDataHandler(PLAYER_SCENARIO_META, (entity: EntityMp, value: unknown) => {
      if (isPlayer(entity)) this._apply(entity, readScenario(value), 0);
    });
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if (isPlayer(entity)) this._apply(entity, readScenario(entity.getVariable(PLAYER_SCENARIO_META)), 0);
    });
    mp.events.add("entityStreamOut", (entity: EntityMp) => {
      if (isPlayer(entity) && entity !== mp.players.local) this._started.delete(entity.remoteId);
    });
    mp.events.add("playerQuit", (player: PlayerMp) => {
      if (player) this._started.delete(player.remoteId);
    });

    for (const player of mp.players.streamed) {
      this._apply(player, readScenario(player.getVariable(PLAYER_SCENARIO_META)), 0);
    }
  }

  private _apply(player: PlayerMp, scenario: string | null, attempt: number): void {
    try {
      if (!mp.players.exists(player)) return;
      const handle = Number(player.handle) || 0;
      if (handle === 0) {
        if (scenario !== null && attempt < HANDLE_RETRY_LIMIT) {
          setTimeout(
            () => this._apply(player, readScenario(player.getVariable(PLAYER_SCENARIO_META)), attempt + 1),
            HANDLE_RETRY_MS,
          );
        }
        return;
      }
      if (scenario !== null) {
        mp.game.invoke(SET_CURRENT_PED_WEAPON, handle, WEAPON_UNARMED, true);
        mp.game.invoke(TASK_START_SCENARIO_IN_PLACE, handle, scenario, 0, true);
        this._started.set(player.remoteId, handle);
        return;
      }
      // Immediate clear, so the scenario prop is not thrown on the ground.
      if (this._started.get(player.remoteId) === handle) mp.game.invoke(CLEAR_PED_TASKS_IMMEDIATELY, handle);
      this._started.delete(player.remoteId);
    } catch (error) {
      console.warn("[PlayerScenarioSync] failed to apply a player scenario:", error);
    }
  }
}
