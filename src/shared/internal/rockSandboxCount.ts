interface NativeCollection {
  readonly count?: number;
  all(): readonly unknown[];
  connected?(): readonly unknown[];
}

export function rockSandboxCount(collection: NativeCollection): number {
  // Older hosts have no count. Client players use the roster, not the streamed subset.
  return collection.count ?? (collection.connected?.() ?? collection.all()).length;
}
