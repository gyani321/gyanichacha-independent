"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/auth/auth-provider";

/** Optional guardian target learner (`?learnerId=`), mirroring the dashboard. */
export function useLearnerId(): string | undefined {
  const searchParams = useSearchParams();
  const value = searchParams.get("learnerId");
  return value?.trim() ? value.trim() : undefined;
}

interface LoaderState<T> {
  readonly data: T | null;
  readonly loading: boolean;
  readonly error: boolean;
  readonly reload: () => void;
}

/**
 * Guarded async loader: redirects unauthenticated users to login, clears
 * stale data on learner switch, drops out-of-order responses.
 */
export function useGuardedLoader<T>(load: (learnerId?: string) => Promise<T>): LoaderState<T> {
  const router = useRouter();
  const { status: authStatus, user } = useAuth();
  const learnerId = useLearnerId();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const seq = useRef(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const targetKey = `${user?.uid ?? "anon"}:${learnerId ?? "self"}:${reloadKey}`;
  const [prevKey, setPrevKey] = useState(targetKey);
  if (prevKey !== targetKey) {
    setPrevKey(targetKey);
    setData(null);
    setLoading(true);
    setError(false);
  }

  useEffect(() => {
    if (authStatus === "unauthenticated" || authStatus === "error") {
      router.replace("/login");
      return;
    }
    if (authStatus !== "authenticated" && authStatus !== "verification-required") {
      return;
    }
    const current = ++seq.current;
    let cancelled = false;
    (async () => {
      try {
        const result = await loadRef.current(learnerId);
        if (!cancelled && seq.current === current) {
          setData(result);
          setError(false);
        }
      } catch {
        if (!cancelled && seq.current === current) setError(true);
      } finally {
        if (!cancelled && seq.current === current) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authStatus, learnerId, router, user?.uid, reloadKey]);

  return {
    data,
    loading,
    error,
    reload: () => setReloadKey((key) => key + 1),
  };
}

export function withLearnerQuery(path: string, learnerId?: string): string {
  return learnerId ? `${path}?learnerId=${encodeURIComponent(learnerId)}` : path;
}
