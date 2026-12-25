import { useCallback, useEffect, useState } from "react";

const HOME_SECTION_IDS = [
  "profile",
  "documents",
  "photos",
  "experience",
] as const;

export type BookSectionId = "profile" | "documents" | "photos" | "experience";
type HomeSectionId = (typeof HOME_SECTION_IDS)[number];

const LEGACY_ROUTES: Record<string, string> = {
  "/records": "/documents",
  "/gallery": "/photos",
  "/experience": "/",
};

const SECTION_BY_HASH: Record<string, BookSectionId> = {
  "#profile": "profile",
  "#bio": "profile",
  "#documents": "documents",
  "#records": "documents",
  "#photos": "photos",
  "#gallery": "photos",
  "#experience": "experience",
};

interface BookLocation {
  path: string;
  activeId: BookSectionId | "";
}

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

function sectionFromHash(hash: string): BookSectionId | undefined {
  return SECTION_BY_HASH[hash.toLowerCase()];
}

/** Map old public URLs and section hashes to the current hybrid routes. */
export function resolveBookPath(pathname: string, _hash = ""): string {
  const normalized = normalizePath(pathname);
  if (LEGACY_ROUTES[normalized] !== undefined) return LEGACY_ROUTES[normalized];
  return normalized;
}

/** Resolve the home section or the section represented by a dedicated route. */
export function resolveBookSection(pathname: string, hash = ""): BookSectionId | "" {
  const normalized = normalizePath(pathname);
  if (normalized === "/") return sectionFromHash(hash) ?? "profile";
  if (normalized === "/experience") return "experience";
  if (normalized === "/records") return "documents";
  if (normalized === "/gallery") return "photos";
  if (normalized === "/documents") return "documents";
  if (normalized === "/photos") return "photos";
  return "";
}

function canonicalHash(path: string, activeId: BookSectionId | "", hash: string): string {
  if (path !== "/") return "";
  if (hash === "") return "";
  return activeId === "" ? "" : `#${activeId}`;
}

function canonicalUrl(path: string, search: string, hash: string): string {
  return `${path}${search}${hash}`;
}

function readBookLocation(): BookLocation {
  const pathname = normalizePath(window.location.pathname);
  const path = resolveBookPath(pathname, window.location.hash);
  const resolvedSection = resolveBookSection(pathname, window.location.hash);
  const activeId = resolvedSection || (path === "/documents" ? "documents" : path === "/photos" ? "photos" : "");
  const hash = pathname === "/experience"
    ? "#experience"
    : canonicalHash(path, activeId, window.location.hash);
  const nextUrl = canonicalUrl(path, window.location.search, hash);
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl !== currentUrl && (path !== pathname || hash !== window.location.hash)) {
    window.history.replaceState(null, "", nextUrl);
  }

  return {
    path,
    activeId: activeId || (path === "/" ? "profile" : ""),
  };
}

function preferredScrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}

function scrollToSection(sectionId: HomeSectionId, behavior: ScrollBehavior = "smooth") {
  document.getElementById(sectionId)?.scrollIntoView({ behavior, block: "start" });
}

function replaceSectionHash(sectionId: HomeSectionId) {
  const nextUrl = `/${window.location.search}#${sectionId}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (currentUrl !== nextUrl) window.history.replaceState(null, "", nextUrl);
}

export function useBookRoute() {
  const [location, setLocation] = useState(readBookLocation);

  useEffect(() => {
    const syncFromBrowserLocation = () => {
      const next = readBookLocation();
      setLocation(next);
      if (next.path === "/" && HOME_SECTION_IDS.some((id) => id === next.activeId)) {
        window.requestAnimationFrame(() => {
          scrollToSection(next.activeId as HomeSectionId, preferredScrollBehavior());
        });
      }
    };

    window.addEventListener("popstate", syncFromBrowserLocation);
    window.addEventListener("hashchange", syncFromBrowserLocation);
    return () => {
      window.removeEventListener("popstate", syncFromBrowserLocation);
      window.removeEventListener("hashchange", syncFromBrowserLocation);
    };
  }, []);

  useEffect(() => {
    if (location.path !== "/") return;

    let observer: IntersectionObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let initialObserverNotification = true;

    const connectSectionObserver = () => {
      if (observer !== null) return;
      const sections = HOME_SECTION_IDS.map((id) => document.getElementById(id));
      if (sections.some((section) => section === null)) return;

      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top);
          const nextId = visible[0]?.target.id;
          if (!HOME_SECTION_IDS.some((id) => id === nextId)) return;

          const sectionId = nextId as HomeSectionId;
          const skipHashSync = initialObserverNotification;
          initialObserverNotification = false;
          setLocation((current) => {
            if (current.path !== "/" || current.activeId === sectionId) return current;
            if (!skipHashSync) replaceSectionHash(sectionId);
            return { path: "/", activeId: sectionId };
          });
        },
        { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
      );

      sections.forEach((section) => {
        if (section !== null) observer?.observe(section);
      });
      mutationObserver?.disconnect();

      const initialSection = sectionFromHash(window.location.hash);
      const initialHomeSection = HOME_SECTION_IDS.find((id) => id === initialSection);
      if (initialHomeSection !== undefined) {
        window.requestAnimationFrame(() => scrollToSection(initialHomeSection, "instant"));
      }
    };

    connectSectionObserver();
    if (observer === null) {
      mutationObserver = new MutationObserver(connectSectionObserver);
      mutationObserver.observe(document.body, { childList: true, subtree: true });
      if (observer !== null) mutationObserver.disconnect();
    }

    return () => {
      observer?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [location.path]);

  const navigateToSection = useCallback((sectionId: string) => {
    if (!HOME_SECTION_IDS.some((id) => id === sectionId)) return;
    const safeSectionId = sectionId as HomeSectionId;
    const nextUrl = `/${window.location.search}#${safeSectionId}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== nextUrl) window.history.pushState(null, "", nextUrl);
    setLocation({ path: "/", activeId: safeSectionId });
    window.requestAnimationFrame(() => {
      scrollToSection(safeSectionId, preferredScrollBehavior());
    });
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const normalized = normalizePath(nextPath);
    const path = resolveBookPath(normalized);
    if (path === "/") {
      const activeId = resolveBookSection(normalized, normalized === "/experience" ? "#experience" : "");
      navigateToSection(activeId || "profile");
      return;
    }

    const activeId = resolveBookSection(path);
    const nextUrl = canonicalUrl(path, window.location.search, canonicalHash(path, activeId, ""));
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== nextUrl) window.history.pushState(null, "", nextUrl);
    setLocation({ path, activeId: activeId || (path === "/" ? "profile" : "") });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [navigateToSection]);

  return {
    path: location.path,
    activeId: location.activeId,
    navigate,
    navigateToSection,
    isChapter: location.path === "/",
  };
}
