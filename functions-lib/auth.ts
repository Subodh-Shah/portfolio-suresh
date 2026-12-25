import { createRemoteJWKSet, jwtVerify } from "jose";

import { firebaseProjectId, type B2Env } from "./b2";

export class AuthError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "AuthError";
  }
}

const firebaseJwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export async function requireFirebaseAdmin(request: Request, env: B2Env): Promise<string> {
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new AuthError("Sign in is required.", 401);

  const projectId = firebaseProjectId(env);
  let uid: string;
  try {
    const verified = await jwtVerify(token, firebaseJwks, {
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });
    uid = verified.payload.sub ?? "";
  } catch {
    throw new AuthError("The Firebase login is invalid or expired.", 401);
  }
  if (!uid) throw new AuthError("The Firebase login has no user ID.", 401);

  const membershipUrl = new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/admins/${encodeURIComponent(uid)}`,
  );
  const membership = await fetch(membershipUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!membership.ok) throw new AuthError("This account is not an admin.", 403);
  const document = await membership.json() as {
    fields?: { role?: { stringValue?: string } };
  };
  if (document.fields?.role?.stringValue !== "admin") {
    throw new AuthError("This account is not an admin.", 403);
  }
  return uid;
}
