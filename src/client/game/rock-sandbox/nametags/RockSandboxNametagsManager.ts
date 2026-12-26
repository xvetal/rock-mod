import { type RockSandboxNametags, type RockSandboxPlayer as NativePlayer } from "@rock-sandbox/types/client";
import { type INametag, type INametagConfig, type INametagsManager } from "../../common/nametags/INametagsManager";
import { type IPlayer } from "../../../entities/common/player/IPlayer";
import { RockSandboxPlayer } from "../../../entities/rock-sandbox/player/RockSandboxPlayer";
import { getRockSandbox } from "../../../internal/getRockSandbox";
import { rockSandboxNotImplemented } from "../../../../shared/internal/rockSandboxNotImplemented";

// The minimum host declarations predate the optional custom-label API.
interface CustomNametags {
  configure(options: INametagConfig): void;
  set(player: NativePlayer, label: INametag): void;
  clear(player: NativePlayer): void;
  clearAll(): void;
}

function native(method: keyof CustomNametags): CustomNametags {
  const tags = getRockSandbox().nametags as RockSandboxNametags & CustomNametags;
  if (typeof tags?.[method] !== "function") {
    return rockSandboxNotImplemented("client", `RockSandboxNametagsManager.${method}`);
  }
  return tags;
}

export class RockSandboxNametagsManager implements INametagsManager {
  public setEnabled(enabled: boolean): void {
    getRockSandbox().nametags.setEnabled(enabled);
  }

  public configure(options: INametagConfig): void {
    native("configure").configure(options);
  }

  public set(player: IPlayer, label: INametag): void {
    native("set").set(RockSandboxPlayer.unwrap(player), label);
  }

  public clear(player: IPlayer): void {
    native("clear").clear(RockSandboxPlayer.unwrap(player));
  }

  public clearAll(): void {
    native("clearAll").clearAll();
  }
}
