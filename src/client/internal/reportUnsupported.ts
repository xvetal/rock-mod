const reportedKeys = new Set<string>();

/** Logs a refused platform call once per key, so callers see the refusal without flooding the log. */
export const reportUnsupportedOnce = (key: string, message: string): void => {
  if (reportedKeys.has(key)) return;
  reportedKeys.add(key);
  console.error(message);
};
