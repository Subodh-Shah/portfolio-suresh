import { doc, getDoc } from "firebase/firestore";

import { getFirebaseRuntime } from "../config/firebase";
import { getFirebaseCode, toAppError } from "../utils/firebaseErrors";

/**
 * Admin authorization check.
 *
 * Authentication answers "who is signed in"; this answers "who may edit the
 * portfolio". Admin records live at admins/{uid} and are created manually in
 * the Firebase console — clients can never create or modify them (Security
 * Rules deny every write to admins/).
 *
 * Missing record or permission-denied → false (not an admin).
 * Transient/network failures throw so the UI can offer a retry instead of
 * misreporting an outage as "access denied".
 */
export async function verifyAdminAccess(uid: string): Promise<boolean> {
  try {
    const { db } = getFirebaseRuntime();
    const snapshot = await getDoc(doc(db, "admins", uid));
    if (!snapshot.exists()) return false;
    const data: unknown = snapshot.data();
    return (
      typeof data === "object" &&
      data !== null &&
      "role" in data &&
      (data as { role?: unknown }).role === "admin"
    );
  } catch (error) {
    const code = getFirebaseCode(error);
    if (code === "firestore/permission-denied" || code === "firestore/not-found") {
      return false;
    }
    throw toAppError(error);
  }
}
