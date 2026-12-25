import { firebaseProjectId, isSafeMediaKey, presignB2Object, type B2Env } from "../../../functions-lib/b2";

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

export const onRequestGet: PagesFunction<B2Env> = async ({ request, env }) => {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isSafeMediaKey(key)) return new Response("Not found.", { status: 404 });

  try {
    const projectId = firebaseProjectId(env);
    const apiKey = env.FIREBASE_WEB_API_KEY?.trim() || env.VITE_FIREBASE_API_KEY?.trim();
    const documentUrl = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/site/public`,
    );
    if (apiKey) documentUrl.searchParams.set("key", apiKey);
    const response = await fetch(documentUrl);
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
};
