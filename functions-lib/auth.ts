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
  { timeoutDuration: 5_000 },
);

export async function requireFirebaseAdmin(request: Request, env: B2Env): Promise<string> {
  const authorization = request.headers.get("Authorization") ?? "";
  if (authorization.length > 8_192) throw new AuthError("The Firebase login is invalid or expired.", 401);
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new AuthError("Sign in is required.", 401);

  const projectId = firebaseProjectId(env);
  let uid: string;
  try {
    const verified = await jwtVerify(token, firebaseJwks, {
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "auth_time"],
    });
    uid = verified.payload.sub ?? "";
  } catch {
    throw new AuthError("The Firebase login is invalid or expired.", 401);
  }
  if (!uid || uid.length > 128) throw new AuthError("The Firebase login has no user ID.", 401);

  const membershipUrl = new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/admins/${encodeURIComponent(uid)}`,
  );
  const membership = await fetch(membershipUrl, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5_000),
  });
  if (membership.status === 401) {
    throw new AuthError("The Firebase login is invalid or expired.", 401);
  }
  if (membership.status === 403 || membership.status === 404) {
    throw new AuthError("This account is not an admin.", 403);
  }
  if (!membership.ok) throw new Error("Could not verify admin membership.");
  const document = await membership.json() as {
    fields?: { role?: { stringValue?: string } };
  };
  if (document.fields?.role?.stringValue !== "admin") {
    throw new AuthError("This account is not an admin.", 403);
  }
  return uid;
}
