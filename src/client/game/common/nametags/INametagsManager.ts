import { type IPlayer } from "../../../entities/common/player/IPlayer";

export interface INametagColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a?: number;
}

export interface INametagConfig {
  readonly mode?: "default" | "custom";
  readonly maxDistance?: number;
  readonly fadeStartDistance?: number;
  readonly heightOffset?: number;
  readonly showHealth?: boolean;
  readonly showArmour?: boolean;
  readonly showPlayerId?: boolean;
  readonly showVoice?: boolean;
  readonly occlusion?: boolean;
  readonly avoidOverlap?: boolean;
  readonly style?: {
    readonly fontSize?: number;
    readonly color?: INametagColor;
    readonly outline?: boolean;
    readonly shadow?: boolean;
    readonly background?: boolean;
  };
}

export interface INametag {
  readonly text?: string;
  readonly color?: INametagColor;
  readonly visible?: boolean;
  readonly showPlayerId?: boolean;
}

export interface INametagsManager {
  setEnabled(enabled: boolean): void;
  /** RockSandbox only. Changes presentation on this connection, never player.name. */
  configure(options: INametagConfig): void;
  /** Replace the current remote stream's label in custom mode. */
  set(player: IPlayer, label: INametag): void;
  clear(player: IPlayer): void;
  clearAll(): void;
}
