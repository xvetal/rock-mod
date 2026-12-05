/// <reference types="@vimp-mp/types/client" />

import { type IRuntimeEntityPool, type IUtilsManager, type RuntimeEntityPoolName } from "../common/IUtilsManager";
import { readRuntimeEntityPool, withLocalPlayer } from "../../../shared/internal/runtimeEntityPool";

/**
 * Реализация `IUtilsManager` под VIMP.
 *
 * `hash(value)` — обёртка вокруг `vimp.natives.misc.getHashKey(value)`,
 * который вызывает GTA V натив `GET_HASH_KEY` (joaat). Алгоритм идентичен
 * RageMP'шному `mp.game.joaat(value)`, так что результат бит-в-бит совпадает —
 * хеши моделей/нативов из shared-кода (`@shared/common/enums/Model`,
 * `WeaponHash.*`, etc.) валидны в обеих интеграциях.
 *
 * **Hot path:** `hash(weaponName)` вызывается каждый render-tick из
 * `WeaponAmmoDisplayService.renderAmmo` для резолва hash'а текущего оружия.
 * Это синхронный V8-op без аллокаций, стоимость — единицы микросекунд. JS-side
 * кешировать не нужно: натив сам кеширует на стороне Rust-рантайма.
 */
export class VIMPUtilsManager implements IUtilsManager {
  public hash(value: string): number {
    return vimp.natives.misc.getHashKey(value);
  }

  public getScriptScope(): Readonly<Record<string, unknown>> {
    return { vimp };
  }

  public readRuntimeEntities(pool: RuntimeEntityPoolName): IRuntimeEntityPool | null {
    const source = (vimp as unknown as Record<string, unknown>)[pool];
    const entities = readRuntimeEntityPool(source);
    if (!entities) return null;
    return { runtime: "vimp", entities: pool === "players" ? withLocalPlayer(source, entities) : entities };
  }
}
