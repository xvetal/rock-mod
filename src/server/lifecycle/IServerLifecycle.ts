/** Startup completion of the server script. */
export interface IServerLifecycle {
  /**
   * Tells the platform that the script finished starting and may accept players.
   * Call once, after the application is fully initialised; returns `false` on a repeated call.
   */
  markReady(): boolean;
}

/** A completed signal is final. A platform exception allows the caller to retry. */
export function createServerLifecycle(signal?: () => boolean): IServerLifecycle {
  let ready = false;

  return {
    markReady(): boolean {
      if (ready) {
        return false;
      }
      ready = true;

      try {
        return signal ? signal() : true;
      } catch (error) {
        ready = false;
        throw error;
      }
    },
  };
}
