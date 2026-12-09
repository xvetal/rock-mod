/** Work to finish before the server stops. The platform waits for a returned promise. */
export type ServerStoppingHandler = () => void | Promise<void>;

/** Startup completion and graceful stop of the server script. */
export interface IServerLifecycle {
  /**
   * Tells the platform that the script finished starting and may accept players.
   * Call once, after the application is fully initialised; returns `false` on a repeated call.
   */
  markReady(): boolean;

  /**
   * Runs `handler` when the server stops gracefully (Ctrl+C, SIGTERM), after players are
   * disconnected and before the script is stopped. No `rm::playerDisconnected` is sent for the
   * players still online, so save them here. The platform waits for a returned promise, within
   * its own time limit. Returns `false` where the platform has no graceful stop: the handler is
   * then never called.
   */
  onStopping(handler: ServerStoppingHandler): boolean;
}

/**
 * A completed readiness signal is final; a platform exception allows the caller to retry.
 * Without `subscribeStopping` the platform has no graceful stop.
 */
export function createServerLifecycle(
  signal?: () => boolean,
  subscribeStopping?: (handler: ServerStoppingHandler) => void,
): IServerLifecycle {
  let ready = false;

  return {
    onStopping(handler: ServerStoppingHandler): boolean {
      if (!subscribeStopping) {
        return false;
      }
      subscribeStopping(handler);
      return true;
    },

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
