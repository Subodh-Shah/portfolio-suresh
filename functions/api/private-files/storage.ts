import { listB2ObjectVersions, presignB2Object, type B2ObjectVersion } from "../../../functions-lib/b2";
import type { PrivateFile, PrivateFilesEnv } from "../../../functions-lib/privateFiles";

async function deleteObjectVersion(env: PrivateFilesEnv, object: B2ObjectVersion): Promise<boolean> {
  try {
    const signed = await presignB2Object(env, "DELETE", object.key, { versionId: object.versionId });
    const response = await fetch(signed, { method: "DELETE", signal: AbortSignal.timeout(60_000) });
    return response.ok;
  } catch {
    return false;
  }
}

async function versionsForKeys(env: PrivateFilesEnv, keys: ReadonlySet<string>, prefix?: string): Promise<B2ObjectVersion[]> {
  const versions: B2ObjectVersion[] = [];
  if (prefix) versions.push(...(await listB2ObjectVersions(env, prefix)).filter((item) => keys.has(item.key)));
  for (const key of keys) {
    if (prefix?.startsWith(`private-files/`) && key.startsWith(prefix)) continue;
    versions.push(...(await listB2ObjectVersions(env, key)).filter((item) => item.key === key));
  }
  return [...new Map(versions.map((item) => [`${item.key}\0${item.versionId}`, item])).values()];
}

function usedByOtherFiles(file: PrivateFile, others: readonly PrivateFile[]): Set<string> {
  return new Set(others.filter((other) => other.id !== file.id)
    .flatMap((other) => [other.originalKey, other.thumbnailKey, ...(other.cleanupKeys ?? [])])
    .filter((key): key is string => key !== undefined));
}

function uploadPrefix(file: PrivateFile): string | undefined {
  const prefix = `private-files/${file.id}/`;
  return file.originalKey.startsWith(prefix) ? prefix : file.cleanupPrefix;
}

/** Retries cleanup for superseded revisions while preserving objects referenced by another file. */
export async function cleanupSupersededObjects(
  env: PrivateFilesEnv,
  file: PrivateFile,
  otherFiles: readonly PrivateFile[],
): Promise<PrivateFile> {
  const prefix = file.cleanupPrefix ?? uploadPrefix(file);
  const shared = usedByOtherFiles(file, otherFiles);
  const current = new Set([file.originalKey, ...(file.thumbnailKey ? [file.thumbnailKey] : [])]);
  const keys = [...(file.cleanupKeys ?? [])];
  let prefixVersions: B2ObjectVersion[] = [];
  if (prefix) try {
    prefixVersions = await listB2ObjectVersions(env, prefix);
    keys.push(...prefixVersions.map((item) => item.key));
  } catch { return { ...file, cleanupPrefix: prefix }; }
  const pending: string[] = [];
  const staleKeys = new Set(keys);
  const eligible = new Set([...staleKeys].filter((key) => !current.has(key) && !shared.has(key)));
  const listed = prefixVersions.filter((item) => eligible.has(item.key));
  const listedKeys = new Set(listed.map((item) => item.key));
  for (const key of eligible) {
    try {
      const versions = listedKeys.has(key) ? listed.filter((item) => item.key === key) : await versionsForKeys(env, new Set([key]), prefix);
      if (!(await Promise.all(versions.map((item) => deleteObjectVersion(env, item)))).every(Boolean)) pending.push(key);
    } catch { pending.push(key); }
  }
  return pending.length > 0
    ? { ...file, cleanupKeys: pending, ...(prefix ? { cleanupPrefix: prefix } : {}) }
    : { ...file, cleanupKeys: undefined, cleanupPrefix: undefined };
}

/** Removes every object for a file, including stale revisions from earlier replacements. */
export async function deletePrivateFileObjects(
  env: PrivateFilesEnv,
  file: PrivateFile,
  otherFiles: readonly PrivateFile[],
): Promise<boolean> {
  const shared = usedByOtherFiles(file, otherFiles);
  const keys = new Set([file.originalKey, ...(file.thumbnailKey ? [file.thumbnailKey] : []), ...(file.cleanupKeys ?? [])]);
  const prefix = uploadPrefix(file);
  let versions: B2ObjectVersion[];
  try {
    const listed = prefix ? await listB2ObjectVersions(env, prefix) : [];
    if (prefix) for (const object of listed) keys.add(object.key);
    const exactKeys = new Set([...keys].filter((key) => !prefix || !key.startsWith(prefix)));
    versions = [...listed, ...await versionsForKeys(env, exactKeys)];
  } catch { return false; }
  let allRemoved = true;
  for (const object of versions) {
    if (!shared.has(object.key) && !await deleteObjectVersion(env, object)) allRemoved = false;
  }
  return allRemoved;
}

/** Sweeps app-owned private objects that are no longer in the live catalog. */
export async function sweepUnreferencedPrivateObjects(env: PrivateFilesEnv, files: readonly PrivateFile[]): Promise<void> {
  const active = new Set(files.flatMap((file) => [file.originalKey, ...(file.thumbnailKey ? [file.thumbnailKey] : [])]));
  const versions = await listB2ObjectVersions(env, "private-files/");
  for (const object of versions) {
    if (active.has(object.key)) continue;
    if (!await deleteObjectVersion(env, object)) throw new Error("Backblaze could not remove an unreferenced private version.");
  }
}
