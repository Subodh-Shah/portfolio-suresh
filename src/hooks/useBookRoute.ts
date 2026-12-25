import { useCallback, useEffect, useState } from "react";

const ROUTES = new Set(["/", "/records", "/gallery", "/experience"]);
const LEGACY_HASHES: Record<string, string> = {
  "#bio": "/",
  "#records": "/records",
  "#photos": "/gallery",
  "#experience": "/experience",
};

export function resolveBookPath(pathname: string, hash = ""): string {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/photos") return "/gallery";
  if (normalized === "/" && LEGACY_HASHES[hash] !== undefined) {
    return LEGACY_HASHES[hash];
  }
  return normalized;
}

function currentPath(): string {
  const resolved = resolveBookPath(window.location.pathname, window.location.hash);
  if (resolved !== (window.location.pathname.replace(/\/+$/, "") || "/")) {
    window.history.replaceState(null, "", resolved);
  }
  return resolved;
}

export function useBookRoute() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const updateFromHistory = () => setPath(currentPath());
    window.addEventListener("popstate", updateFromHistory);
    window.addEventListener("hashchange", updateFromHistory);
    return () => {
      window.removeEventListener("popstate", updateFromHistory);
      window.removeEventListener("hashchange", updateFromHistory);
    };
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (!ROUTES.has(nextPath) || nextPath === path) return;
    window.history.pushState(null, "", nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [path]);

  return { path, navigate, isChapter: ROUTES.has(path) };
}
