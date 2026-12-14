import "@vimp-mp/types/server";

// The preview runtime exposes proximity voice controls ahead of @vimp-mp/types 2.3.0-preview.1.
declare module "@vimp-mp/types/server" {
  interface VoiceProximityRange {
    readonly maxDistance: number;
    readonly fullVolumeDistance: number;
  }

  interface VoiceManager {
    getProximityRange(): VoiceProximityRange;
    setProximityRange(maxDistance: number, fullVolumeDistance?: number): boolean;
  }

  interface VimpServer {
    readonly supportsVoiceProximityRange?: true;
  }
}
