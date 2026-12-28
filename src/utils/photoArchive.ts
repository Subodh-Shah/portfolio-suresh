import { appLog } from "./appLog";

export interface ArchivePhoto {
  title: string;
  downloadUrl: string;
  filename: string;
  album: "photos" | "profile" | "passport";
}

function uniqueFilename(name: string, used: Set<string>) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let candidate = name;
  let index = 2;
  while (used.has(candidate.toLowerCase())) candidate = `${base}-${index++}${ext}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

/** Fetch original download URLs only. ZIP compression preserves the fetched bytes. */
export async function createPhotoArchive(photos: readonly ArchivePhoto[], fetchFile: typeof fetch = fetch) {
  const usedNames = new Set<string>();
  const archive: Record<string, Uint8Array> = {};
  const failures: string[] = [];
  for (const photo of photos) {
    try {
      const response = await fetchFile(photo.downloadUrl, { mode: "cors", credentials: "omit" });
      if (!response.ok) {
        appLog("warn", "photo-download", "original-fetch-failed", response.status);
        throw new Error("Original fetch failed");
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length === 0) throw new Error("Empty original");
      const folder = photo.album === "profile" ? "portfolio-portrait"
        : photo.album === "passport" ? "passport-size-photo" : "work-photos";
      archive[`${folder}/${uniqueFilename(photo.filename, usedNames)}`] = bytes;
    } catch {
      failures.push(photo.title);
      appLog("warn", "photo-download", "original-unavailable");
    }
  }
  const count = Object.keys(archive).length;
  if (count === 0) return { bytes: null, count, failures };
  const { zipSync } = await import("fflate");
  return { bytes: zipSync(archive, { level: 6 }), count, failures };
}
