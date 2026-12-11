import { RAGE_DIMENSION_META } from "../../../../shared/internal/rageDimensionMeta";

/** A world object as the dimension table sees it. */
export interface IRageDimensionHolder {
  readonly isExists: boolean;
  /** The dimension the mod asked for. */
  readonly dimension: number;
  /** Moves the engine entity to another engine dimension without changing `dimension`. */
  relocateDimension(physical: number): void;
}

function isAlive(holder: IRageDimensionHolder): boolean {
  try {
    return holder.isExists;
  } catch {
    return false;
  }
}

/**
 * The mod works with ordinary dimensions; RAGE truncates a ped's dimension to a byte.
 * A dimension that gets a ped, and does not fit a byte, receives a byte slot for every entity in it.
 */
class RageDimensionTable {
  private readonly _slotOf = new Map<number, number>();

  private readonly _ownerOf = new Map<number, number>();

  private readonly _sources = new Set<() => Iterable<IRageDimensionHolder>>();

  private _listening = false;

  public addSource(source: () => Iterable<IRageDimensionHolder>): void {
    this._sources.add(source);
    if (this._listening) return;
    this._listening = true;
    // Client peds of the player's dimension need the same slot as server ones.
    mp.events.add(RAGE_DIMENSION_META.pedSlotRequest, (player: PlayerMp) => {
      if (!mp.players.exists(player)) return;
      this.toPhysical(this.toLogical(player.dimension), true);
    });
  }

  public toPhysical(logical: number, holdsPed: boolean): number {
    if (logical === 0) return 0;
    const slot = this._slotOf.get(logical);
    if (slot !== undefined) return slot;
    if (logical >= RAGE_DIMENSION_META.pedLimit) {
      if (!holdsPed) return logical;
    } else if (logical !== RAGE_DIMENSION_META.parked && !this._ownerOf.has(logical)) {
      return logical;
    }
    return this._allocate(logical);
  }

  public toLogical(physical: number): number {
    return this._ownerOf.get(physical) ?? physical;
  }

  private *_holders(): IterableIterator<IRageDimensionHolder> {
    for (const source of this._sources) {
      for (const holder of source()) {
        if (isAlive(holder)) yield holder;
      }
    }
  }

  private _allocate(logical: number): number {
    const inUse = new Set<number>();
    for (const holder of this._holders()) inUse.add(holder.dimension);
    for (const [owner, slot] of this._slotOf) {
      if (inUse.has(owner)) continue;
      this._slotOf.delete(owner);
      this._ownerOf.delete(slot);
    }

    const { firstSlot, lastSlot, pedLimit, parked } = RAGE_DIMENSION_META;
    if (logical < pedLimit && logical !== parked && !this._ownerOf.has(logical)) return logical;
    for (let slot = lastSlot; slot >= firstSlot; slot--) {
      if (this._ownerOf.has(slot)) continue;
      // A small dimension used as is keeps its own number.
      if (slot !== logical && inUse.has(slot) && !this._slotOf.has(slot)) continue;
      this._slotOf.set(logical, slot);
      this._ownerOf.set(slot, logical);
      for (const holder of this._holders()) {
        if (holder.dimension === logical) holder.relocateDimension(slot);
      }
      return slot;
    }

    // Otherwise the ped would land in the shared world or in a dimension owned by another slot; it is parked instead.
    console.error(
      `[rock-mod] RAGE: all ${lastSlot - firstSlot + 1} ped dimension slots are busy; a ped of dimension ${logical} is parked in ${parked} and nobody sees it`,
    );
    return parked;
  }
}

export const rageDimensions = new RageDimensionTable();
