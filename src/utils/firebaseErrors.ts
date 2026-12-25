import type { AppError, AppErrorCode } from "../types/common";

/**
 * Firebase error normalization.
 *
 * Raw Firebase exceptions are never rendered. Every failure maps to a stable
 * application code plus a human-readable message; the original error stays on
 * `cause` for diagnostics only.
 */

const PUBLIC_MESSAGES: Record<AppErrorCode, string> = {
  unknown: "Something went wrong. Please try again.",
  unauthenticated: "Your session has expired. Please sign in again.",
  "permission-denied": "You do not have permission to perform this action.",
  "not-found": "The requested content could not be found.",
  "invalid-input": "Please review the highlighted fields and try again.",
  network: "A network error occurred. Check your connection and try again.",
  unavailable: "The service is temporarily unavailable. Please try again.",
  quota: "Too many requests. Please wait a moment and try again.",
  aborted: "The operation was cancelled.",
};

const FIREBASE_CODE_MAP: Record<string, AppErrorCode> = {
  // Firebase Auth
  "auth/unauthenticated": "unauthenticated",
  "auth/invalid-credential": "unauthenticated",
  "auth/invalid-email": "invalid-input",
  "auth/missing-password": "invalid-input",
  "auth/user-disabled": "unauthenticated",
  "auth/user-not-found": "unauthenticated",
  "auth/wrong-password": "unauthenticated",
  "auth/too-many-requests": "quota",
  "auth/network-request-failed": "network",
  "auth/requires-recent-login": "unauthenticated",
  "auth/operation-not-allowed": "unavailable",

  // Cloud Firestore
  "firestore/permission-denied": "permission-denied",
  "firestore/unauthenticated": "unauthenticated",
  "firestore/not-found": "not-found",
  "firestore/invalid-argument": "invalid-input",
  "firestore/failed-precondition": "invalid-input",
  "firestore/aborted": "aborted",
  "firestore/cancelled": "aborted",
  "firestore/deadline-exceeded": "unavailable",
  "firestore/unavailable": "unavailable",
  "firestore/resource-exhausted": "quota",
  "firestore/internal": "unknown",
  "network-request-failed": "network",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function getFirebaseCode(error: unknown): string | null {
  return isRecord(error) && typeof error.code === "string" ? error.code : null;
}

export function isAppError(value: unknown): value is AppError {
  if (!(value instanceof Error) || !isRecord(value)) return false;
  const { code, message } = value;
  return (
    typeof code === "string" &&
    typeof message === "string" &&
    Object.prototype.hasOwnProperty.call(PUBLIC_MESSAGES, code)
  );
}

export function createAppError(
  code: AppErrorCode,
  message?: string,
  cause?: unknown,
): AppError {
  const base = new Error(
    message ?? PUBLIC_MESSAGES[code],
    cause !== undefined ? { cause } : undefined,
  );
  return Object.assign(base, { code });
}

/** Preserves every field validation message while keeping the AppError contract. */
export function createFieldValidationError(
  fieldErrors: Record<string, string>,
  message = "Review the highlighted fields and try again.",
): AppError {
  const error = new Error(message);
  return Object.assign(error, {
    code: "invalid-input" as const,
    fieldErrors: { ...fieldErrors },
  });
}

export function toAppError(error: unknown, context?: AppErrorCode): AppError {
  if (isAppError(error)) return error;

  const code = getFirebaseCode(error);
  const mapped: AppErrorCode =
    code !== null && FIREBASE_CODE_MAP[code] !== undefined
      ? FIREBASE_CODE_MAP[code]
      : (context ?? "unknown");

  return createAppError(mapped, PUBLIC_MESSAGES[mapped], error);
}
