import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { BookContents } from "./components/BookContents";
import { ExperienceSection } from "./components/ExperienceSection";
import { Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import { NotWritten } from "./components/NotWritten";
import { PublicStatus } from "./components/PublicStatus";
import { RecordsSection } from "./components/RecordsSection";
import { ThemeToggle } from "./components/ThemeToggle";
import { starterSite } from "./content/site";
import { useAsync } from "./hooks/useAsync";
import { useBookRoute } from "./hooks/useBookRoute";
import type { SiteContent } from "./types/site";

const CHAPTER_PATHS = ["/", "/records", "/gallery", "/experience"] as const;
const CHAPTERS: Record<string, { title: string; folio: string }> = {
  "/": { title: "The opening", folio: "01" },
  "/records": { title: "Personal records", folio: "12" },
  "/gallery": { title: "The gallery", folio: "24" },
  "/experience": { title: "Work and experience", folio: "38" },
};
const GalleryChapter = lazy(async () => {
  const module = await import("./components/GalleryChapter");
  return { default: module.GalleryChapter };
});

interface PageTurn {
  id: number;
  direction: "forward" | "backward";
  kind: "single" | "double" | "distant";
}

async function loadPublicSiteContent() {
  const { getSiteContent } = await import("./services/siteService");
  return getSiteContent();
}

function useDocumentMeta(site: SiteContent | null, path: string): void {
  useEffect(() => {
    const chapter = CHAPTERS[path];
    const name = site?.name ?? "Personal volume";
    const title = chapter ? `${chapter.title} — ${name}` : `Not Written — ${name}`;
    document.title = title.trim();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta !== null) {
      meta.content = chapter && site !== null
        ? `${site.name}: ${chapter.title}. ${site.intro}`
        : "An unwritten chapter in this personal book.";
    }
  }, [path, site]);
}

function ChapterMarker({ number, note }: { number: string; note: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 pt-10 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:px-10 lg:px-14">
      <span className="font-mono tabular-nums">{number}</span>
      <span className="h-px w-10 bg-border" aria-hidden="true" />
      <span>{note}</span>
    </div>
  );
}

export function PublicSite() {
  const query = useAsync(loadPublicSiteContent, []);
  const saved = query.status === "success" ? query.data : null;
  const site = saved?.site ?? (query.status === "empty" ? starterSite : null);
  const { path, navigate } = useBookRoute();
  const previousPathRef = useRef(path);
  const [turn, setTurn] = useState<PageTurn | null>(null);

  useDocumentMeta(site, path);
  const chapter = CHAPTERS[path];

  useEffect(() => {
    const previous = previousPathRef.current;
    previousPathRef.current = path;
    const oldIndex = CHAPTER_PATHS.indexOf(previous as (typeof CHAPTER_PATHS)[number]);
    const newIndex = CHAPTER_PATHS.indexOf(path as (typeof CHAPTER_PATHS)[number]);
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
      setTurn(null);
      return;
    }
    const distance = Math.abs(newIndex - oldIndex);
    const nextTurn: PageTurn = {
      id: Date.now(),
      direction: newIndex > oldIndex ? "forward" : "backward",
      kind: distance === 1 ? "single" : distance === 2 ? "double" : "distant",
    };
    setTurn(nextTurn);
    const timer = window.setTimeout(() => setTurn((current) => current?.id === nextTurn.id ? null : current), 760);
    return () => window.clearTimeout(timer);
  }, [path]);

  if (chapter === undefined && site === null) {
    return (
      <div className="book-site min-h-screen bg-background text-foreground">
        <main id="book-reading" tabIndex={-1} className="mx-auto max-w-6xl">
          <NotWritten path={path} onNavigate={navigate} />
        </main>
        <BookContents activePath="" onNavigate={navigate} />
      </div>
    );
  }

  if (site === null) {
    if (query.status === "error" && query.error !== null) {
      const setupNeeded = query.error.code === "invalid-input";
      return (
        <PublicStatus
          title={setupNeeded ? "This book isn’t connected yet" : "The book couldn’t be opened"}
          description={query.error.message}
          action={setupNeeded ? (
            <a href="/admin" className="btn btn-primary">Open the editor</a>
          ) : (
            <button type="button" onClick={query.reload} className="btn btn-primary">Try again</button>
          )}
        />
      );
    }
    return <PublicStatus title="Opening the book…" loading />;
  }

  return (
    <div className="book-site min-h-screen overflow-x-clip bg-background text-foreground">
      <a
        href="#book-reading"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to chapter
      </a>

      <div className="book-layout mx-auto max-w-[96rem] lg:pr-[19rem]">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-6 pt-5 sm:px-10 lg:px-14">
          <a href="/" onClick={(event) => { event.preventDefault(); navigate("/"); }} className="group inline-flex min-h-11 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-9 place-items-center rounded-full border border-border text-xs font-serif font-semibold">S.</span>
            <span>
              <span className="block font-serif text-base font-semibold leading-tight">{site.name}</span>
              <span className="block text-[0.65rem] uppercase tracking-[0.15em] text-muted-foreground">A personal volume</span>
            </span>
          </a>
          <ThemeToggle />
        </header>

        <main id="book-reading" tabIndex={-1} className="book-reading relative mx-auto mt-3 max-w-6xl">
          {turn !== null && turn.kind !== "distant" && (
            <div key={turn.id} aria-hidden="true" className={`book-turn-layer book-turn-${turn.direction} book-turn-${turn.kind}`}>
              {turn.kind === "double" && <span className="book-turn-layer-second" />}
            </div>
          )}
          <div key={path} className={`book-chapter-content ${turn?.kind === "distant" ? "book-chapter-arrive" : ""}`}>
            {path === "/" && <Hero site={site} />}
            {path === "/records" && (
              <>
                <ChapterMarker number="02" note="Documents and portraits" />
                {site.resumeKey || site.profilePhotoKey || site.passportPhotoKey ? (
                  <RecordsSection site={site} />
                ) : (
                  <section className="container-page pb-20 sm:pb-24" aria-labelledby="records-empty-heading">
                    <h1 id="records-empty-heading" className="font-serif text-5xl font-semibold tracking-tight">Records</h1>
                    <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">This chapter is ready for the documents and portraits added through the editor.</p>
                  </section>
                )}
              </>
            )}
            {path === "/gallery" && (
              <Suspense fallback={<p role="status" className="container-page py-16 text-sm text-muted-foreground">Opening the Gallery chapter…</p>}>
                <GalleryChapter site={site} />
              </Suspense>
            )}
            {path === "/experience" && (
              <>
                <ChapterMarker number="04" note="Selected work" />
                <ExperienceSection entries={site.experience} />
              </>
            )}
            {chapter === undefined && <NotWritten path={path} onNavigate={navigate} />}
          </div>
        </main>

        <Footer site={site} />
      </div>
      <BookContents activePath={chapter ? path : ""} onNavigate={navigate} />
    </div>
  );
}
