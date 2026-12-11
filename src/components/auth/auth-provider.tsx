"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import {
  AuthServiceError,
  refreshEmailVerification,
  resendVerificationEmail,
  subscribeToAuthState,
} from "@/services/auth";

/** Safe, display-only view of the Firebase user. Never includes tokens. */
export interface AuthUserSummary {
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly emailVerified: boolean;
  /** e.g. ["password"], ["google.com"] */
  readonly providers: readonly string[];
}

export type AuthStatus =
  | "initializing"
  | "unauthenticated"
  | "authenticated"
  // Signed in but email not yet verified (password accounts). Google
  // accounts arrive verified from the provider.
  | "verification-required"
  // Reserved for Phase 4B.3 onboarding (profiles do not exist yet).
  | "onboarding-required"
  | "error";

export interface AuthContextValue {
  readonly status: AuthStatus;
  readonly user: AuthUserSummary | null;
  /** Seconds until another verification email may be sent (0 = allowed now). */
  readonly verificationCooldownSeconds: number;
  /** Reload the user and refresh verification status. */
  refreshUser: () => Promise<boolean>;
  /** Send a verification email, honoring a 60s cooldown. Throws AuthServiceError. */
  resendVerification: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const VERIFICATION_COOLDOWN_MS = 60_000;

function summarize(user: User): AuthUserSummary {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    providers: user.providerData.map((entry) => entry.providerId),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("initializing");
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const lastVerificationSentAt = useRef(0);

  const reloadedUids = useRef(new Set<string>());

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(
      (firebaseUser) => {
        if (!firebaseUser) {
          setUser(null);
          setStatus("unauthenticated");
          return;
        }
        const summary = summarize(firebaseUser);
        setUser(summary);
        setStatus(summary.emailVerified ? "authenticated" : "verification-required");
        // A just-verified session restored from persistence can carry a stale
        // emailVerified=false; reload once per uid so claims/token refresh.
        if (!firebaseUser.emailVerified && !reloadedUids.current.has(firebaseUser.uid)) {
          reloadedUids.current.add(firebaseUser.uid);
          void firebaseUser.reload().catch(() => undefined);
        }
      },
      () => {
        setStatus("error");
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      const remaining = Math.ceil(
        (lastVerificationSentAt.current + VERIFICATION_COOLDOWN_MS - Date.now()) / 1000,
      );
      setCooldownSeconds(Math.max(0, remaining));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const refreshUser = useCallback(async () => {
    const verified = await refreshEmailVerification();
    if (verified) {
      setUser((current) => (current ? { ...current, emailVerified: true } : current));
      setStatus((current) => (current === "verification-required" ? "authenticated" : current));
    }
    return verified;
  }, []);

  const resendVerification = useCallback(async () => {
    const waitMs = lastVerificationSentAt.current + VERIFICATION_COOLDOWN_MS - Date.now();
    if (waitMs > 0) {
      setCooldownSeconds(Math.ceil(waitMs / 1000));
      throw new AuthServiceError("too-many-requests", "Verification email cooldown active.");
    }
    await resendVerificationEmail();
    lastVerificationSentAt.current = Date.now();
    setCooldownSeconds(VERIFICATION_COOLDOWN_MS / 1000);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      verificationCooldownSeconds: cooldownSeconds,
      refreshUser,
      resendVerification,
    }),
    [status, user, cooldownSeconds, refreshUser, resendVerification],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
