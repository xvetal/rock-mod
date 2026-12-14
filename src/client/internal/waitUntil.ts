/** Default wait for an entity handle or a streamed asset. */
export const DEFAULT_READY_TIMEOUT_MS = 10_000;

const POLL_MS = 16;

interface IWaiter {
  readonly isDone: () => boolean;
  readonly deadline: number;
  readonly resolve: (done: boolean) => void;
}

let waiters: IWaiter[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function check(isDone: () => boolean): boolean {
  try {
    return isDone();
  } catch {
    return false;
  }
}

function tick(): void {
  timer = null;
  const now = Date.now();
  const pending: IWaiter[] = [];
  const current = waiters;
  waiters = pending;

  // Forward order: callers awaiting the same target resume in the order they asked.
  for (const waiter of current) {
    if (check(waiter.isDone)) waiter.resolve(true);
    else if (now >= waiter.deadline) waiter.resolve(false);
    else pending.push(waiter);
  }

  if (waiters.length > 0 && timer === null) timer = setTimeout(tick, POLL_MS);
}

/** Resolves `true` once `isDone()` holds, `false` after `timeoutMs`. One shared timer serves all waiters. */
export function waitUntil(isDone: () => boolean, timeoutMs: number = DEFAULT_READY_TIMEOUT_MS): Promise<boolean> {
  if (check(isDone)) return Promise.resolve(true);

  return new Promise<boolean>((resolve) => {
    waiters.push({ isDone, deadline: Date.now() + timeoutMs, resolve });
    if (timer === null) timer = setTimeout(tick, POLL_MS);
  });
}

/** Resolves `true` once the entity exists and has a game handle. */
export function waitForEntityHandle(
  entity: { readonly handle: number; readonly isExists: boolean },
  timeoutMs?: number,
): Promise<boolean> {
  return waitUntil(() => Boolean(entity.handle) && entity.isExists, timeoutMs);
}
