import { firebaseProjectId, isSafeMediaKey, listB2ObjectVersions, presignB2Object, type B2Env } from "../../../functions-lib/b2";
import { AuthError, requireFirebaseAdmin } from "../../../functions-lib/auth";
import { readBoundedRequestBody } from "../../../functions-lib/http";
import { clientRateLimitKey, enforceRateLimit, RateLimitExceeded } from "../../../functions-lib/rateLimit";

interface FirestoreValue {
  stringValue?: string;
  mapValue?: { fields?: Record<string, FirestoreValue> };
  arrayValue?: { values?: FirestoreValue[] };
}

function containsString(value: FirestoreValue | undefined, target: string): boolean {
  if (!value) return false;
  if (value.stringValue === target) return true;
  if (Object.values(value.mapValue?.fields ?? {}).some((child) => containsString(child, target))) return true;
  return (value.arrayValue?.values ?? []).some((child) => containsString(child, target));
}

function collectStrings(value: FirestoreValue | undefined, output = new Set<string>()): Set<string> {
  if (!value) return output;
  if (value.stringValue !== undefined) output.add(value.stringValue);
  Object.values(value.mapValue?.fields ?? {}).forEach((child) => collectStrings(child, output));
  (value.arrayValue?.values ?? []).forEach((child) => collectStrings(child, output));
  return output;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Deletes replaced or removed public Admin uploads once Firestore no longer references them. */
export async function handleMediaCleanup(request: Request, env: B2Env): Promise<Response> {
  try {
    await enforceRateLimit(env.API_RATE_LIMITER, clientRateLimitKey(request, "api"));
    await requireFirebaseAdmin(request, env);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const body = await readBoundedRequestBody(request, 32 * 1024);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(body));
    if (typeof parsed !== "object" || parsed === null) return json({ error: "A media cleanup request is required." }, 400);
    const requestBody = parsed as { keys?: unknown; sweep?: unknown };
    if ((requestBody.keys !== undefined && !Array.isArray(requestBody.keys)) || (requestBody.sweep !== undefined && typeof requestBody.sweep !== "boolean")) {
      return json({ error: "The media cleanup request is invalid." }, 400);
    }
    const candidates = (requestBody.keys ?? []) as unknown[];
    if (candidates.length > 100 || !candidates.every((key) => typeof key === "string" && isSafeMediaKey(key))) {
      return json({ error: "The media key list is invalid." }, 400);
    }
    const projectId = firebaseProjectId(env);
    const apiKey = env.FIREBASE_WEB_API_KEY?.trim() || env.VITE_FIREBASE_API_KEY?.trim();
    const documentUrl = new URL(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/site/public`);
    if (apiKey) documentUrl.searchParams.set("key", apiKey);
    const response = await fetch(documentUrl, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return json({ error: "Current media references could not be checked." }, 503);
    const document: { fields?: Record<string, FirestoreValue> } = await response.json();
    const referenced = Object.values(document.fields ?? {});
    const activeKeys = new Set(referenced.flatMap((value) => [...collectStrings(value)]));
    const removed: string[] = [];
    for (const key of new Set(candidates as string[])) {
      if (referenced.some((value) => containsString(value, key))) continue;
      const versions = (await listB2ObjectVersions(env, key)).filter((item) => item.key === key);
      for (const version of versions) {
        const signed = await presignB2Object(env, "DELETE", version.key, { versionId: version.versionId });
        const deleted = await fetch(signed, { method: "DELETE", signal: AbortSignal.timeout(60_000) });
        if (!deleted.ok) throw new Error("Backblaze could not remove an old media version.");
      }
      removed.push(key);
    }
    if (requestBody.sweep) {
      const prefixes = ["public/portfolio/", "images/", "profile/", "passport/", "resume/"];
      for (const prefix of prefixes) {
        for (const object of await listB2ObjectVersions(env, prefix)) {
          if (activeKeys.has(object.key)) continue;
          const signed = await presignB2Object(env, "DELETE", object.key, { versionId: object.versionId });
          const deleted = await fetch(signed, { method: "DELETE", signal: AbortSignal.timeout(60_000) });
          if (!deleted.ok) throw new Error("Backblaze could not remove an unreferenced media version.");
        }
      }
    }
    return json({ removed });
  } catch (error) {
    if (error instanceof RateLimitExceeded) return json({ error: "Too many requests. Wait a minute and try again." }, 429);
    if (error instanceof AuthError) return json({ error: error.message }, error.status);
    return json({ error: "Old media could not be cleared from private storage." }, 503);
  }
}
