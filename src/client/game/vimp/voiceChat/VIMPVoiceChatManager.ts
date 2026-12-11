import { type IVoiceChatManager } from "@RockMod/client/game";

/** The script owns the microphone like on RageMP: unmuted transmits on proximity, muted keeps it closed. */
export class VIMPVoiceChatManager implements IVoiceChatManager {
  public readonly platformProximityVolume = true;

  /** Built-in control (`transmitEnabled === null`) may transmit by the platform keys, so it never counts as muted. */
  public getMuted(): boolean {
    const control = vimp.voice.transmitEnabled;
    if (control === null) return false;
    return control === false || !vimp.voice.enabled || vimp.voice.state.serverMuted;
  }

  public setMuted(value: boolean): void {
    vimp.voice.setTransmitEnabled(!value);
  }
}
