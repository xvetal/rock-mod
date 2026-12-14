import { type IStorageManager } from "../../common/storage/IStorageManager";

export class VIMPStorageManager implements IStorageManager {
  public getData<T>(key: string): T | null {
    return vimp.storage.getItem<T>(key);
  }

  public setData<T>(key: string, value: T): void {
    // VIMP rejects `undefined`; storing nothing means the key is gone, as `getData` then returns null.
    if (value === undefined) {
      vimp.storage.removeItem(key);
      return;
    }
    vimp.storage.setItem(key, value);
  }

  public removeData(key: string): void {
    vimp.storage.removeItem(key);
  }

  public clearData(prefix?: string): void {
    vimp.storage.clear(prefix);
  }
}
