export interface IBrowserHandle {
  readonly isAlive: boolean;
  execute(code: string): void;
  /** Queue an event for `rockSandboxUI.on`. Throws on platforms without native page events. */
  emit(eventName: string, ...args: unknown[]): void;
  destroy(): void;
  setOrderId?(orderId: number): void;
  /** Optional native overlay input gate; visibility is unchanged. */
  setInputEnabled?(enabled: boolean): void;
  /** Accepted Android HUD permission, not the current hit map. Absent on unsupported hosts. */
  readonly hudTouchEnabled?: boolean | undefined;
  /** Permit touch regions on a passive page without changing full browser input. */
  setHudTouchEnabled?(enabled: boolean): void;
}

export interface IBrowserManager {
  create(url: string): void;
  createInstance(url: string): IBrowserHandle;
  destroy(): void;
  execute(code: string): void;
  /** Target only the primary browser created by `create`. Throws on platforms without native page events. */
  emit(eventName: string, ...args: unknown[]): void;
  /** Runs `code` in every live screen browser of this client; returns how many. */
  executeAll(code: string): number;
  /** Page-side JS that sends the value of `argExpression` to client `onInternal(eventName)` handlers. */
  pageToClientScript(eventName: string, argExpression: string): string;
}
