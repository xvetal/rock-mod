/**
 * Whether reads already reflect the commands sent to players and entities.
 * On a platform that queues commands (RockSandbox), each one takes the next
 * number of one server-wide sequence and is applied on a later server pass;
 * reads show the state of the last pass. Elsewhere commands apply at once and
 * both numbers stay `0n`.
 */
export interface IServerCommands {
  /** The number of the last command queued so far. */
  queued(): bigint;
  /**
   * The number of the last command the state read now includes: a command has
   * reached reads once this is at least its number. Commands are not applied
   * while the server stops, so it no longer grows then.
   */
  applied(): bigint;
}

/** Without `read` the platform applies commands at once. */
export function createServerCommands(read?: { queued(): bigint; applied(): bigint }): IServerCommands {
  if (!read) {
    return { queued: () => 0n, applied: () => 0n };
  }
  return { queued: () => read.queued(), applied: () => read.applied() };
}
