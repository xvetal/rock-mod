import "@vimp-mp/types/server";

// Preview APIs missing from @vimp-mp/types 2.3.0-preview.1. See vimp-types commit 15a0463 for entity APIs.
declare module "@vimp-mp/types/server" {
  interface VoiceProximityRange {
    readonly maxDistance: number;
    readonly fullVolumeDistance: number;
  }

  interface VoiceManager {
    getProximityRange(): VoiceProximityRange;
    setProximityRange(maxDistance: number, fullVolumeDistance?: number): boolean;
  }

  interface Player {
    alpha: number;
    collision: boolean;
    setCollision(enabled: boolean, keepPhysics?: boolean): boolean;
    frozen: boolean;
    collisionWithPlayers: boolean;
    movementClipset: string | null;
    strafeClipset: string | null;
  }

  interface Vehicle {
    alpha: number;
    readonly hitch: {
      readonly tractor: Vehicle | null;
      readonly kind: "trailer" | "tow";
      readonly locked: boolean;
    } | null;
    hitchTo(tractor: Vehicle, options?: { kind?: "trailer" | "tow"; locked?: boolean }): boolean;
    unhitch(): boolean;
  }

  interface VimpServer {
    readonly supportsVoiceProximityRange?: true;
    readonly supportsEntityVisibility?: true;
    readonly supportsEntityPhysics?: true;
    readonly supportsPlayerClipsets?: true;
    readonly supportsPlayerAttach?: true;
    readonly supportsVehicleTrailer?: true;
  }
}
