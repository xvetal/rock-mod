import {
  type IAreaBlipCreateOptions,
  type IBlipCreateOptions,
  type IBlipsManager,
  type IEntityBlipCreateOptions,
  type IRadiusBlipCreateOptions,
} from "../../common";
import { createAreaBlip, createEntityBlip, createRadiusBlip, type HandleBlip } from "../../common/blip/HandleBlip";
import { RageWorldObjectsManager } from "../worldObject/RageWorldObjectsManager";
import { type RageWorldObjectsIterator } from "../worldObject/RageWorldObjectsIterator";
import { RageBlip } from "./RageBlip";

export interface IRageBlipCreateOptions extends IBlipCreateOptions {}

// RageMP marks entities without a server counterpart with this remote id.
const NO_REMOTE_ID = 65535;

export class RageBlipsManager extends RageWorldObjectsManager<RageBlip> implements IBlipsManager {
  public constructor() {
    super({
      baseObjectsType: "blip",
    });
  }

  // Server blips sit in the RageMP pool without a creation event; adopt them before every pass.
  public override get iterator(): RageWorldObjectsIterator<RageBlip> {
    this._syncServerBlips();
    return super.iterator;
  }

  public override findByRemoteID(remoteId: number): RageBlip | null {
    this._syncServerBlips();
    return super.findByRemoteID(remoteId);
  }

  // A destroyed blip may stay registered (no entityDestroyed for it); drop it instead of returning a dead one.
  public override findByID(id: number): RageBlip | null {
    const blip = super.findByID(id);
    if (blip && !blip.isExists) {
      this.unregisterBaseObject(blip);
      return null;
    }
    return blip;
  }

  // Deleting a blip the game already removed only unregisters it.
  public override deleteById(id: number): RageBlip {
    const blip = this.baseObjects.get(id);
    if (!blip) {
      throw new Error(`BaseObject [blip] with id ${id} not found`);
    }
    if (blip.isExists) blip.destroy();
    if (this.baseObjects.get(id) === blip) this.unregisterBaseObject(blip);
    return blip;
  }

  public create(options: IRageBlipCreateOptions): RageBlip {
    const { sprite, position, global = false, ...createOptions } = options;

    const mpEntity = mp.blips.new(sprite, new mp.Vector3(position), createOptions);
    mpEntity.isExists = (): boolean => mp.blips.exists(mpEntity);
    // RageMP reuses ids of destroyed blips.
    const stale = this.baseObjects.get(mpEntity.id);
    if (stale) this.unregisterBaseObject(stale);

    const blip = new RageBlip({
      mpEntity: mpEntity as unknown as EntityMp,
      global,
      name: options.name ?? "",
    });
    this.registerBaseObject(blip);

    return blip;
  }

  public createRadius(options: IRadiusBlipCreateOptions): HandleBlip {
    return createRadiusBlip(mp.game.hud, options);
  }

  public createArea(options: IAreaBlipCreateOptions): HandleBlip {
    return createAreaBlip(mp.game.hud, options);
  }

  public createForEntity(options: IEntityBlipCreateOptions): HandleBlip {
    return createEntityBlip(mp.game.hud, options);
  }

  private _syncServerBlips(): void {
    for (const blip of Array.from(this.baseObjects.values())) {
      if (!blip.isExists) this.unregisterBaseObject(blip);
    }

    mp.blips.forEach((mpBlip) => {
      const remoteId = mpBlip.remoteId;
      if (typeof remoteId !== "number" || remoteId === NO_REMOTE_ID) return;
      if (!mp.blips.exists(mpBlip)) return;
      const registered = this.findByID(mpBlip.id);
      if (registered) return;

      mpBlip.isExists = (): boolean => mp.blips.exists(mpBlip);
      this.registerBaseObject(
        new RageBlip({
          mpEntity: mpBlip as unknown as EntityMp,
          global: true,
          name: (mpBlip as unknown as { name?: string }).name ?? "",
        }),
      );
    });
  }
}
