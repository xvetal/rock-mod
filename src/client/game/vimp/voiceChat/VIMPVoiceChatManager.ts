import { type IVoiceChatManager } from "@RockMod/client/game";

/** The script owns the microphone like on RageMP: unmuted transmits on proximity, muted keeps it closed. */
export class VIMPVoiceChatManager implements IVoiceChatManager {
  public getMuted(): boolean {
    return vimp.voice.transmitEnabled !== true || !vimp.voice.enabled || vimp.voice.state.serverMuted;
  }

  public setMuted(value: boolean): void {
    vimp.voice.setTransmitEnabled(!value);
  }
}
