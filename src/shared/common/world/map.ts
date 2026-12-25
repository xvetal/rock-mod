/** Identity of the loaded project, independent of player dimensions and waypoints. */
export interface IRockModWorldMap {
  /** Catalog ID of the startup scene, or null for an unregistered scene. */
  readonly id: string | null;
  readonly variant: string | null;
  /** Display name, not a unique identifier. */
  readonly name: string;
  /** Gameplay content hash used for network compatibility, not a persistent map ID. */
  readonly contentHash: string;
}

export interface IWorldInfo {
  /** No snapshot on platforms without map metadata or in a runtime without a project. */
  readonly map: IRockModWorldMap | null;
}
