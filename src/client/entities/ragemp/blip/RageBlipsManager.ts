import { type IBlipCreateOptions, type IBlipsManager } from "../../common";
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

  public create(options: IRageBlipCreateOptions): RageBlip {
    const { sprite, position, global = false, ...createOptions } = options;

    const mpEntity = mp.blips.new(sprite, new mp.Vector3(position), createOptions);
    mpEntity.isExists = (): boolean => mp.blips.exists(mpEntity);

    const blip = new RageBlip({
      mpEntity: mpEntity as unknown as EntityMp,
      global,
      name: options.name ?? "",
    });
    this.registerBaseObject(blip);

    return blip;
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
