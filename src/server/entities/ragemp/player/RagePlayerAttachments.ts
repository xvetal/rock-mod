import { PLAYER_ATTACH_META, type IPlayerAttachMeta } from "../../../../shared/internal/entityPresentationMeta";
import { type IPlayer, type IPlayerAttachOptions } from "../../common/player/IPlayer";
import { type IVector3D } from "../../../../shared/common/utils/math/Vectors";
import { RockMod } from "../../../RockMod";
import { type PlayerDetachReason, ServerInternalEventName } from "../../../net/common/events/types";

/**
 * RAGE cannot attach players on the server: the child's variable names the parent and bone, and every client
 * streaming both attaches the child's ped locally. One player child per parent, no chains, as on VIMP.
 */
class RagePlayerAttachments {
  /** Child id → parent id. */
  private readonly _parents = new Map<number, number>();

  public attach(
    child: IPlayer,
    parent: IPlayer,
    bone: number,
    offset: IVector3D,
    rotation: IVector3D,
    options: IPlayerAttachOptions | undefined,
  ): boolean {
    let refusal: string | null = null;
    if (child.id === parent.id) refusal = "a self link";
    else if (child.dimension !== parent.dimension) refusal = "another dimension";
    else if (this._parents.has(parent.id)) refusal = "the parent hangs on another player";
    else if (this._carries(child.id)) refusal = "the child carries a player";
    else if (this._carriesOther(parent.id, child.id)) refusal = "the parent carries another player";
    if (refusal !== null) {
      console.warn(`[rock-mod] attachTo of player ${child.id} to ${parent.id} refused: ${refusal}`);
      return false;
    }
    const meta: IPlayerAttachMeta = {
      parent: parent.id,
      bone,
      offset: [offset.x, offset.y, offset.z],
      rotation: [rotation.x, rotation.y, rotation.z],
      collision: options?.collision === true,
      fixedRotation: options?.fixedRotation !== false,
    };
    this._parents.set(child.id, parent.id);
    child.setNetData(PLAYER_ATTACH_META, meta);
    return true;
  }

  public detach(child: IPlayer, reason: PlayerDetachReason): boolean {
    const parentId = this._parents.get(child.id);
    if (parentId === undefined) return false;
    this._parents.delete(child.id);
    if (child.isExists) child.setNetData(PLAYER_ATTACH_META, null);
    const parent = RockMod.instance.players.findByID(parentId);
    RockMod.instance.net.events.emitInternal(ServerInternalEventName.PlayerDetached, child, parent, reason);
    return true;
  }

  public parentOf(child: IPlayer): IPlayer | null {
    const parentId = this._parents.get(child.id);
    return parentId === undefined ? null : RockMod.instance.players.findByID(parentId);
  }

  /** The player left: its child drops off; a leaving child just stops hanging. */
  public onQuit(player: IPlayer): void {
    this._parents.delete(player.id);
    for (const [childId, parentId] of Array.from(this._parents)) {
      if (parentId !== player.id) continue;
      const child = RockMod.instance.players.findByID(childId);
      if (child) this.detach(child, "parentDestroyed");
      else this._parents.delete(childId);
    }
  }

  /** A child keeps its dimension: a move of either side ends the link. */
  public onDimensionChange(player: IPlayer): void {
    if (this._parents.has(player.id)) this.detach(player, "dimension");
    for (const [childId, parentId] of Array.from(this._parents)) {
      if (parentId !== player.id) continue;
      const child = RockMod.instance.players.findByID(childId);
      if (child) this.detach(child, "dimension");
    }
  }

  private _carries(playerId: number): boolean {
    for (const parentId of this._parents.values()) if (parentId === playerId) return true;
    return false;
  }

  private _carriesOther(parentId: number, childId: number): boolean {
    for (const [child, parent] of this._parents) if (parent === parentId && child !== childId) return true;
    return false;
  }
}

export const ragePlayerAttachments = new RagePlayerAttachments();
