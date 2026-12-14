/**
 * Latest-request guard for async admin loaders (Phase 5B.1D, F-01).
 *
 * Only the most recently started request may commit state; slower stale
 * responses are ignored. Pure logic so the behaviour is unit-testable
 * without a DOM.
 */
export interface LatestRequestGuard {
  begin(): number;
  isCurrent(id: number): boolean;
  invalidate(): void;
}

export function createLatestRequestGuard(): LatestRequestGuard {
  let current = 0;
  return {
    begin(): number {
      current += 1;
      return current;
    },
    isCurrent(id: number): boolean {
      return id === current;
    },
    invalidate(): void {
      current += 1;
    },
  };
}
