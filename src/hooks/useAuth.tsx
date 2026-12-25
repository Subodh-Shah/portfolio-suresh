import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { getFirebaseAuth } from "../config/firebaseAuth";
import { clearCache } from "../services/contentCache";
import { verifyAdminAccess } from "../services/adminService";
import type { AppError } from "../types/common";
import {
  createAppError,
  getFirebaseCode,
  toAppError,
} from "../utils/firebaseErrors";

/** Overall authentication lifecycle. */
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

/**
 * Administrator authorization lifecycle, tracked separately from auth so the
 * gate can distinguish "checking", "denied", and "verification failed".
 */
export type AdminStatus = "idle" | "checking" | "verified" | "denied" | "error";

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  adminStatus: AdminStatus;
  adminError: AppError | null;
  /** Throws a safe AppError on failure — never a raw Firebase exception. */
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signOutUser: () => Promise<void>;
  /** Re-runs admin verification after a transient failure. */
  recheckAdmin: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const CREDENTIAL_ERROR_CODES: ReadonlySet<string> = new Set([
  "auth/invalid-credential",
  "auth/invalid-email",
  "auth/user-disabled",
  "auth/user-not-found",
  "auth/wrong-password",
  "auth/missing-password",
]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>("idle");
  const [adminError, setAdminError] = useState<AppError | null>(null);

  const runAdminCheck = useCallback(async (uid: string): Promise<void> => {
    setAdminStatus("checking");
    setAdminError(null);
    try {
      const isVerified = await verifyAdminAccess(uid);
      setAdminStatus(isVerified ? "verified" : "denied");
    } catch (error) {
      setAdminStatus("error");
      setAdminError(toAppError(error));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (firebaseUser) => {
      setUser(firebaseUser);
      setStatus(firebaseUser !== null ? "authenticated" : "unauthenticated");
      if (firebaseUser !== null) {
        // One admin membership read per sign-in (never realtime).
        void runAdminCheck(firebaseUser.uid);
      } else {
        setAdminStatus("idle");
        setAdminError(null);
      }
    });
    return unsubscribe;
  }, [runAdminCheck]);

  const signIn = useCallback(
    async (email: string, password: string, rememberMe: boolean): Promise<void> => {
      try {
        const auth = getFirebaseAuth();
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence,
        );
        await signInWithEmailAndPassword(auth, email, password);
      } catch (error) {
        const code = getFirebaseCode(error);
        if (code !== null && CREDENTIAL_ERROR_CODES.has(code)) {
          throw createAppError(
            "unauthenticated",
            "Incorrect email or password.",
            error,
          );
        }
        throw toAppError(error);
      }
    },
    [],
  );

  const signOutUser = useCallback(async (): Promise<void> => {
    try {
      await signOut(getFirebaseAuth());
      clearCache();
    } catch (error) {
      throw toAppError(error);
    }
  }, []);

  const recheckAdmin = useCallback(async (): Promise<void> => {
    const currentUid = getFirebaseAuth().currentUser?.uid ?? null;
    if (currentUid !== null) {
      await runAdminCheck(currentUid);
    }
  }, [runAdminCheck]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      adminStatus,
      adminError,
      signIn,
      signOutUser,
      recheckAdmin,
    }),
    [status, user, adminStatus, adminError, signIn, signOutUser, recheckAdmin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
