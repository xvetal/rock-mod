/** Raw platform entity pools that diagnostics can read. */
export type RuntimeEntityPoolName = "players" | "vehicles" | "peds" | "objects" | "markers" | "blips" | "colshapes";

/** Entities of a raw platform pool, read past every rock-mod wrapper. */
export interface IRuntimeEntityPool {
  /** Name of the platform scripting global the pool belongs to. */
  readonly runtime: string;
  readonly entities: readonly object[];
}

function isObject(value: unknown): value is object {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

interface IPoolListing {
  toArray?: unknown;
  getAll?: unknown;
  all?: unknown;
  forEach?: unknown;
}

function listPool(pool: object): unknown {
  const source = pool as IPoolListing;
  if (typeof source.toArray === "function") return (source.toArray as () => unknown).call(pool);
  if (typeof source.getAll === "function") return (source.getAll as () => unknown).call(pool);
  if (typeof source.all === "function") return (source.all as () => unknown).call(pool);
  if (source.all !== undefined) return source.all;
  if (typeof source.forEach === "function") {
    const collected: unknown[] = [];
    (source.forEach as (callback: (entity: unknown) => void) => void).call(pool, (entity) => collected.push(entity));
    return collected;
  }
  return Symbol.iterator in pool ? pool : null;
}

/** Reads a platform pool through whichever listing it offers; null when it offers none. */
export function readRuntimeEntityPool(pool: unknown): object[] | null {
  if (!isObject(pool)) return null;
  const list = listPool(pool);
  if (!isObject(list) || !(Symbol.iterator in list)) return null;
  return Array.from(list as Iterable<unknown>).filter(isObject);
}

/** Client player pools list remote players; the local one is put first when the pool omits it. */
export function withLocalPlayer(pool: unknown, players: object[]): object[] {
  const local = isObject(pool) ? (pool as { local?: unknown }).local : undefined;
  if (!isObject(local)) return players;
  const localId = (local as { id?: unknown }).id;
  if (
    players.some((player) => player === local || (localId !== undefined && (player as { id?: unknown }).id === localId))
  ) {
    return players;
  }
  return [local, ...players];
}
