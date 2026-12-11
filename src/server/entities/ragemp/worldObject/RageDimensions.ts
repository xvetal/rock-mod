import { RAGE_DIMENSION_META } from "../../../../shared/internal/rageDimensionMeta";

/** A world object as the dimension table sees it. */
export interface IRageDimensionHolder {
  readonly isExists: boolean;
  /** The dimension the mod asked for. */
  readonly dimension: number;
  /** Moves the engine entity to another engine dimension without changing `dimension`. */
  relocateDimension(physical: number): void;
}

/** How often parked peds try to get a slot of their own dimension again. */
const PARKED_RETRY_MS = 5000;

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

  /** Peds held in the parked dimension because no slot was free; their `dimension` is the requested one. */
  private readonly _parked = new Set<IRageDimensionHolder>();

  private _retryTimer: ReturnType<typeof setInterval> | null = null;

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

  public park(holder: IRageDimensionHolder): void {
    this._parked.add(holder);
    if (this._retryTimer) return;
    this._retryTimer = setInterval(() => this._retryParked(), PARKED_RETRY_MS);
  }

  public unpark(holder: IRageDimensionHolder): void {
    if (!this._parked.delete(holder) || this._parked.size > 0 || !this._retryTimer) return;
    clearInterval(this._retryTimer);
    this._retryTimer = null;
  }

  public toPhysical(logical: number, holdsPed: boolean): number {
    return this._resolve(logical, holdsPed, true);
  }

  private _resolve(logical: number, holdsPed: boolean, report: boolean): number {
    if (logical === 0) return 0;
    const slot = this._slotOf.get(logical);
    if (slot !== undefined) return slot;
    if (logical >= RAGE_DIMENSION_META.pedLimit) {
      if (!holdsPed) return logical;
    } else if (logical !== RAGE_DIMENSION_META.parked && !this._ownerOf.has(logical)) {
      return logical;
    }
    return this._allocate(logical, report);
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

  private _retryParked(): void {
    const stillBusy = new Set<number>();
    for (const holder of Array.from(this._parked)) {
      if (!isAlive(holder)) {
        this.unpark(holder);
        continue;
      }
      if (!this._parked.has(holder) || stillBusy.has(holder.dimension)) continue;
      const physical = this._resolve(holder.dimension, true, false);
      if (physical === RAGE_DIMENSION_META.parked) stillBusy.add(holder.dimension);
      // A new slot already moves every holder of the dimension; a small free dimension is taken as is.
      if (physical !== RAGE_DIMENSION_META.parked && this._parked.has(holder)) holder.relocateDimension(physical);
    }
  }

  private _allocate(logical: number, report: boolean): number {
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
    if (report)
      console.error(
        `[rock-mod] RAGE: all ${lastSlot - firstSlot + 1} ped dimension slots are busy; a ped of dimension ${logical} is parked in ${parked} and nobody sees it until a slot is free`,
      );
    return parked;
  }
}

export const rageDimensions = new RageDimensionTable();
