import { firebaseProjectId, isSafeMediaKey, presignB2Object, type B2Env } from "../../../functions-lib/b2";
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

export async function handleMediaDownload(request: Request, env: B2Env): Promise<Response> {
  try {
    await enforceRateLimit(env.API_RATE_LIMITER, clientRateLimitKey(request, "api"));
  } catch (error) {
    if (error instanceof RateLimitExceeded) {
      return new Response("Too many requests. Wait a minute and try again.", {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": String(error.retryAfterSeconds) },
      });
    }
    return new Response("Media service is temporarily unavailable.", { status: 503 });
  }

  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isSafeMediaKey(key)) return new Response("Not found.", { status: 404 });

  try {
    const projectId = firebaseProjectId(env);
    const apiKey = env.FIREBASE_WEB_API_KEY?.trim() || env.VITE_FIREBASE_API_KEY?.trim();
    const documentUrl = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/site/public`,
    );
    if (apiKey) documentUrl.searchParams.set("key", apiKey);
    const response = await fetch(documentUrl, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return new Response("Media is not published.", { status: 404 });
    const document: { fields?: Record<string, FirestoreValue> } = await response.json();
    if (!Object.values(document.fields ?? {}).some((value) => containsString(value, key))) {
      return new Response("Not found.", { status: 404 });
    }

    const download = new URL(request.url).searchParams.get("download") === "1";
    const signedUrl = await presignB2Object(env, "GET", key, { download });
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response("Media service is not configured or unavailable.", { status: 503 });
  }
}
