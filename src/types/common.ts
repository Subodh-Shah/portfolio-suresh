export type AppErrorCode =
  | "unauthenticated"
  | "permission-denied"
  | "not-found"
  | "invalid-input"
  | "network"
  | "unavailable"
  | "quota"
  | "aborted"
  | "unknown";

/** Stable, presentation-safe application error. Raw Firebase errors never reach the UI. */
export interface AppError extends Error {
  code: AppErrorCode;
  cause?: unknown;
  /** Optional field-addressed validation details for forms; absent on global errors. */
  fieldErrors?: Record<string, string>;
}

export type AsyncStatus = "loading" | "success" | "empty" | "error";
export type MutationStatus = "idle" | "submitting" | "success" | "error";
