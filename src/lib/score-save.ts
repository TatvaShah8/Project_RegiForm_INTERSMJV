// Scorers submit full snapshots. Serialize writes and skip superseded queued snapshots.
const tails = new Map<string, Promise<void>>();

export function beginScoreSave(key: string) {
  const ready = tails.get(key) ?? Promise.resolve();
  let release!: () => void;
  const tail = new Promise<void>(resolve => { release = resolve; });
  tails.set(key, tail);
  const latest = () => tails.get(key) === tail;
  return {
    ready,
    latest,
    finish() {
      if (latest()) tails.delete(key);
      release();
    },
  };
}
