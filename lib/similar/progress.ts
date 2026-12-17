export type Progress = { scanned: number; total: number };

// A batch made progress if either scanned or total changed (total shrinks
// when non-games are dropped).
export function hasProgressed(prev: Progress | null, next: Progress): boolean {
  if (!prev) return true;
  return prev.scanned !== next.scanned || prev.total !== next.total;
}
