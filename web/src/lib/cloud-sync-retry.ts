export function cloudSnapshotRetryDelay(attempt: number) {
  const boundedAttempt = Number.isFinite(attempt) ? Math.max(0, Math.min(5, Math.floor(attempt))) : 0;
  return Math.min(30_000, 1_000 * 2 ** boundedAttempt);
}
