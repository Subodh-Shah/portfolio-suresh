import type { AdminStatus, AuthStatus } from "../hooks/useAuth";

export type AdminGateView = "loading" | "signed-out" | "checking" | "denied" | "error" | "verified";

export function adminGateView(status: AuthStatus, adminStatus: AdminStatus): AdminGateView {
  if (status === "loading") return "loading";
  if (status === "unauthenticated") return "signed-out";
  if (adminStatus === "idle" || adminStatus === "checking") return "checking";
  if (adminStatus === "denied") return "denied";
  if (adminStatus === "error") return "error";
  return "verified";
}
