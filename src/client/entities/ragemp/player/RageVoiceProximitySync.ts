import { RAGE_VOICE_RANGE_META } from "@shared/internal/ragePlayerSyncMeta";

const TICK_INTERVAL_MS = 100;

/** Remote id → volume the script set with `setVoiceVolume`; missing = 1. */
export const rageScriptVoiceVolumes = new Map<number, number>();

/**
 * RAGE plays voice at the script volume at any distance: here positional voice fades linearly to
 * zero at the server's proximity range, on top of the script volume. Non-positional voice (calls) is not faded.
 */
export class RageVoiceProximitySync {
  /** Remote id → volume last written to the game. */
  private readonly _applied = new Map<number, number>();

  private _lastTickAt = 0;

  public register(): void {
    mp.events.add("playerQuit", (player: PlayerMp) => {
      if (!player) return;
      rageScriptVoiceVolumes.delete(player.remoteId);
      this._applied.delete(player.remoteId);
    });
    mp.events.add("entityStreamIn", (entity: EntityMp) => {
      if ((entity.type as string) === "player") this._applied.delete(entity.remoteId);
    });
    mp.events.add("render", () => {
      const now = Date.now();
      if (now - this._lastTickAt < TICK_INTERVAL_MS) return;
      this._lastTickAt = now;
      try {
        this._tick();
      } catch (error) {
        console.warn("[VoiceProximitySync] failed to apply:", error);
      }
    });
  }

  private _tick(): void {
    const local = mp.players.local;
    if (!local) return;
    const range = Number(local.getVariable(RAGE_VOICE_RANGE_META));
    const origin = local.position;
    for (const player of mp.players.streamed) {
      if (player === local || !mp.players.exists(player)) continue;
      const base = rageScriptVoiceVolumes.get(player.remoteId) ?? 1;
      let volume = base;
      if (player.voice3d && Number.isFinite(range) && range > 0) {
        const { x, y, z } = player.position;
        const distance = Math.hypot(x - origin.x, y - origin.y, z - origin.z);
        volume = distance >= range ? 0 : base * (1 - distance / range);
      }
      if (this._applied.get(player.remoteId) === volume) continue;
      player.voiceVolume = volume;
      this._applied.set(player.remoteId, volume);
    }
  }
}
