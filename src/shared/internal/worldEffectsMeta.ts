/** RAGE has no server world effects: the server sends these events and the client adapter plays them. */
export const RAGE_WORLD_EFFECTS_EVENTS = {
  /** One-shot particle for the players that stream its point. */
  particle: "rockMod:fx:particle",
  explosion: "rockMod:fx:explosion",
  /** Kept effects (looped particles, fires) added or replaced; sent to every player. */
  keep: "rockMod:fx:keep",
  drop: "rockMod:fx:drop",
  /** Client asks for every kept effect once its adapter is ready. */
  request: "rockMod:fx:request",
} as const;

export interface IRageFxPoint {
  x: number;
  y: number;
  z: number;
}

export interface IRageFxTarget {
  /** `player`, `vehicle`, `object` or `ped`. */
  type: string;
  remoteId: number;
  bone?: number | string;
  offset?: IRageFxPoint;
}

export interface IRageFxParticle {
  asset: string;
  name: string;
  scale: number;
  color?: { r: number; g: number; b: number };
}

export interface IRageFxOneShot {
  position: IRageFxPoint;
  target?: IRageFxTarget;
  particle: IRageFxParticle;
}

export interface IRageFxExplosion {
  position: IRageFxPoint;
  type: number;
  damageScale: number;
  audible: boolean;
  invisible: boolean;
  cameraShake: number;
}

export interface IRageFxKept {
  id: number;
  dimension: number;
  /** Clients start a point effect within this distance; an entity effect while the entity streams. */
  range: number;
  position: IRageFxPoint;
  target?: IRageFxTarget;
  particle?: IRageFxParticle;
  fire?: { maxChildren: number; gasFire: boolean };
}
