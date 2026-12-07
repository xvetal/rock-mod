/** Dimension seen in every dimension, as on RAGE (uint32 max; -1 is the same value signed). */
export const VIMP_GLOBAL_DIMENSION = 4294967295;

export function isGlobalDimension(dimension: number): boolean {
  return dimension === VIMP_GLOBAL_DIMENSION || dimension === -1;
}

export function isSeenInDimension(entityDimension: number, playerDimension: number): boolean {
  return isGlobalDimension(entityDimension) || entityDimension === playerDimension;
}

/** A client-created entity whose presence follows the local player's dimension. */
export interface IVIMPDimensionBound {
  readonly isExists: boolean;
  readonly dimension: number;
  applyDimensionVisibility(seen: boolean): void;
}

/**
 * VIMP keeps the dimension of client-created entities as metadata only, while RAGE hides them from a
 * player in another dimension. VIMP has no dimension-change event, so the local dimension is polled per frame.
 */
const PRUNE_EVERY_FRAMES = 300;

class VIMPLocalDimensionRegistry {
  private readonly _entities = new Set<IVIMPDimensionBound>();

  private _lastDimension: number | null = null;

  private _subscribed = false;

  private _framesSincePrune = 0;

  public get current(): number {
    return vimp.players.local?.dimension ?? 0;
  }

  public add(entity: IVIMPDimensionBound): void {
    this._prune();
    this._entities.add(entity);
    this._subscribe();
    this.refresh(entity);
  }

  public delete(entity: IVIMPDimensionBound): void {
    this._entities.delete(entity);
  }

  /** Re-applies visibility after the entity's own dimension changed. */
  public refresh(entity: IVIMPDimensionBound): void {
    if (!this._entities.has(entity)) return;
    entity.applyDimensionVisibility(isSeenInDimension(entity.dimension, this.current));
  }

  private _subscribe(): void {
    if (this._subscribed) return;
    this._subscribed = true;
    vimp.on("render", () => this._poll());
  }

  private _poll(): void {
    if (this._entities.size === 0) return;
    const dimension = this.current;
    if (dimension === this._lastDimension) {
      // Entities destroyed without delete() would otherwise stay until the next dimension change.
      this._framesSincePrune += 1;
      if (this._framesSincePrune >= PRUNE_EVERY_FRAMES) this._prune();
      return;
    }
    this._lastDimension = dimension;

    for (const entity of this._entities) {
      if (!entity.isExists) {
        this._entities.delete(entity);
        continue;
      }
      try {
        entity.applyDimensionVisibility(isSeenInDimension(entity.dimension, dimension));
      } catch (error) {
        console.error("[VIMPLocalDimension] failed to apply dimension visibility", error);
      }
    }
  }

  private _prune(): void {
    this._framesSincePrune = 0;
    for (const entity of this._entities) {
      if (!entity.isExists) this._entities.delete(entity);
    }
  }
}

export const vimpLocalDimension = new VIMPLocalDimensionRegistry();

interface IVIMPGameEntity {
  readonly handle: number;
  setVisible(visible: boolean): void;
  setCollision(collision: boolean, keepPhysics: boolean): void;
  freezePosition(freeze: boolean): void;
}

/**
 * Hides a client-created ped, object or vehicle outside its dimension: invisible, no collision and frozen,
 * so it neither blocks nor falls through the ground. Wrapper setters made meanwhile are kept and restored.
 */
export class VIMPEntityDimensionState {
  private _hidden = false;

  private _visible = true;

  private _collision = true;

  private _keepPhysics = false;

  private _frozen = false;

  public constructor(private readonly _entity: IVIMPGameEntity) {}

  public get hidden(): boolean {
    return this._hidden;
  }

  public setVisible(visible: boolean): void {
    this._visible = visible;
    if (!this._hidden) this._entity.setVisible(visible);
  }

  public setCollision(collision: boolean, keepPhysics: boolean): void {
    this._collision = collision;
    this._keepPhysics = keepPhysics;
    if (!this._hidden) this._entity.setCollision(collision, keepPhysics);
  }

  public freezePosition(freeze: boolean): void {
    this._frozen = freeze;
    if (!this._hidden) this._entity.freezePosition(freeze);
  }

  /** Pushes the kept state onto a game entity that was recreated, e.g. after a model change. */
  public reapply(): void {
    if (this._hidden) {
      this._entity.setVisible(false);
      this._entity.setCollision(false, false);
      this._entity.freezePosition(true);
      return;
    }
    if (!this._visible) this._entity.setVisible(false);
    if (!this._collision) this._entity.setCollision(false, this._keepPhysics);
    if (this._frozen) this._entity.freezePosition(true);
  }

  public apply(seen: boolean): void {
    if (seen === !this._hidden) return;
    this._hidden = !seen;
    if (this._hidden) {
      // Visibility and collision may also have been set by natives on the handle; keep the real state.
      const handle = this._entity.handle;
      if (handle) {
        this._visible = vimp.natives.entity.isEntityVisible(handle);
        this._collision = !vimp.natives.entity.getEntityCollisionDisabled(handle);
      }
      this._entity.setVisible(false);
      this._entity.setCollision(false, false);
      this._entity.freezePosition(true);
      return;
    }
    this._entity.setVisible(this._visible);
    this._entity.setCollision(this._collision, this._keepPhysics);
    this._entity.freezePosition(this._frozen);
  }
}
