/** Startup completion of the server script. */
export interface IServerLifecycle {
  /**
   * Tells the platform that the script finished starting and may accept players.
   * Call once, after the application is fully initialised; returns `false` on a repeated call.
   */
  markReady(): boolean;
}

/** Signals the platform at most once; `signal` is the platform's own readiness call, if it has one. */
export function createServerLifecycle(signal?: () => boolean): IServerLifecycle {
  let ready = false;

  return {
    markReady(): boolean {
      if (ready) {
        return false;
      }
      ready = true;

      return signal ? signal() : true;
    },
  };
}
