/** Platforms with a global switch only must not pretend to hide individual identities. */
export abstract class UnsupportedCustomNametags {
  protected abstract readonly platform: string;

  public configure(): never {
    throw new Error(`[${this.platform}] game.nametags.configure is not supported`);
  }

  public set(): never {
    throw new Error(`[${this.platform}] game.nametags.set is not supported`);
  }

  public clear(): never {
    throw new Error(`[${this.platform}] game.nametags.clear is not supported`);
  }

  public clearAll(): never {
    throw new Error(`[${this.platform}] game.nametags.clearAll is not supported`);
  }
}
