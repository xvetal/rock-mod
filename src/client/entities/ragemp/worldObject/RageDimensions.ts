import { RAGE_DIMENSION_META } from "../../../../shared/internal/rageDimensionMeta";

/** A client entity whose dimension the mod set itself. */
export interface IRageLocalDimensionHolder {
  readonly isExists: boolean;
  /** Puts the engine entity back in line with the local player after he changed dimension. */
  reapplyDimension(): void;
}

/**
 * Client half of the RAGE dimension mapping: the server publishes the requested dimension of a player
 * whose engine dimension differs; entities created here follow the local player's engine dimension.
 */
class RageClientDimensions {
  private readonly _holders = new Set<IRageLocalDimensionHolder>();

  private _watching = false;

  private _lastLogical = 0;

  private _lastPhysical = 0;

  private _requestedSlotFor: number | null = null;

  public get localLogical(): number {
    const published = mp.players.local.getVariable<number | null>(RAGE_DIMENSION_META.logicalKey);
    return typeof published === "number" ? published : mp.players.local.dimension;
  }

  public toPhysical(logical: number): number {
    const physical = mp.players.local.dimension;
    if (logical === this.localLogical) return physical;
    if (logical === 0) return 0;
    // Any other dimension is unreachable for the local player: park the entity where no player is.
    return logical < RAGE_DIMENSION_META.pedLimit && logical !== physical ? logical : RAGE_DIMENSION_META.parked;
  }

  /** Like `toPhysical`; a ped in the local dimension above a byte asks the server for a slot and moves on reapply. */
  public toPhysicalForPed(logical: number): number {
    const physical = this.toPhysical(logical);
    if (physical >= RAGE_DIMENSION_META.pedLimit && this._requestedSlotFor !== logical) {
      this._requestedSlotFor = logical;
      mp.events.callRemote(RAGE_DIMENSION_META.pedSlotRequest);
    }
    return physical;
  }

  /** Engine dimensions other than the local one are reported as they are. */
  public toLogical(physical: number): number {
    return physical === mp.players.local.dimension ? this.localLogical : physical;
  }

  public track(holder: IRageLocalDimensionHolder): void {
    this._holders.add(holder);
    if (this._watching) return;
    this._watching = true;
    this._lastLogical = this.localLogical;
    this._lastPhysical = mp.players.local.dimension;
    mp.events.add("render", () => this._poll());
  }

  private _poll(): void {
    if (!this._holders.size) return;
    const logical = this.localLogical;
    const physical = mp.players.local.dimension;
    if (logical === this._lastLogical && physical === this._lastPhysical) return;
    this._lastLogical = logical;
    this._lastPhysical = physical;
    this._requestedSlotFor = null;
    for (const holder of this._holders) {
      if (holder.isExists) holder.reapplyDimension();
      else this._holders.delete(holder);
    }
  }
}

export const rageClientDimensions = new RageClientDimensions();
