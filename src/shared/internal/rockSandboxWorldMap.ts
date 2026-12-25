import { type IRockModWorldMap, type IWorldInfo } from "../common/world";
import { rockSandboxNotImplemented } from "./rockSandboxNotImplemented";

/** The native world API is newer than the SDK's minimum host declarations. */
export function rockSandboxWorldMap(host: object, side: "client" | "server"): IRockModWorldMap | null {
  const map = (host as { readonly world?: IWorldInfo })?.world?.map;
  if (map === undefined) return rockSandboxNotImplemented(side, "RockSandboxWorldManager.map");
  return map;
}
