import { lazy, Suspense, useEffect, type ReactNode } from "react";

import { BookContents } from "./components/BookContents";
import { ExperienceSection } from "./components/ExperienceSection";
import { Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import type { PhotoGallerySite } from "./components/GalleryChapter";
import { NotWritten } from "./components/NotWritten";
import { PublicStatus } from "./components/PublicStatus";
import { ThemeToggle } from "./components/ThemeToggle";
import { useAsync } from "./hooks/useAsync";
import { useBookRoute } from "./hooks/useBookRoute";
import type { SiteContent } from "./types/site";
import { isPlaceholderMedia, mediaUrl } from "./utils/media";

const SECTION_TITLES: Record<string, string> = {
  profile: "Profile",
  documents: "Documents",
  photos: "Photos",
  experience: "Experience",
};

const PAGE_TITLES: Record<string, string> = {
  "/documents": "Documents",
  "/photos": "Photos",
};

const GalleryChapter = lazy(async () => {
  const module = await import("./components/GalleryChapter");
  return { default: module.GalleryChapter };
});

const RecordsSection = lazy(async () => {
  const module = await import("./components/RecordsSection");
  return { default: module.RecordsSection };
});

const HomeSections = lazy(async () => {
  const module = await import("./components/HomeSections");
  return { default: module.HomeSections };
});

async function loadPublicSiteContent() {
  const { getSiteContent } = await import("./services/siteService");
  return getSiteContent();
}

function useDocumentMeta(site: SiteContent | null, path: string, activeId: string): void {
  useEffect(() => {
    const name = site?.name ?? "Portfolio";
    const pageTitle = PAGE_TITLES[path];
    const sectionTitle = SECTION_TITLES[activeId];
    const isKnownPage = path === "/" || pageTitle !== undefined;
    document.title = isKnownPage
      ? `${pageTitle ?? sectionTitle ?? "Portfolio"} — ${name}`
      : `Page not found — ${name}`;

    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta !== null) {
      if (site === null || !isKnownPage) {
        meta.content = `This page is not part of ${name}'s portfolio.`;
      } else if (pageTitle === "Documents") {
        meta.content = `${name}: browse and download the public CV and portrait records.`;
      } else if (pageTitle === "Photos") {
        meta.content = `${name}: browse and download portfolio, passport-size, and work photos.`;
      } else {
        meta.content = `${site.name}: ${sectionTitle ?? "Portfolio"}. ${site.intro}`;
      }
    }
  }, [activeId, path, site]);
}

function ChapterMarker({ number, note }: { number: string; note: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 pt-10 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:px-10 lg:px-14">
      <span className="font-mono tabular-nums">{number}</span>
      <span className="h-px w-10 bg-accent/70" aria-hidden="true" />
      <span>{note}</span>
    </div>
  );
}

function EmptyDocuments() {
  return (
    <section className="container-page pb-20 sm:pb-24" aria-labelledby="records-empty-heading">
      <h1 id="records-empty-heading" className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold tracking-tight">
        Documents
      </h1>
      <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
        No public downloads have been added yet.
      </p>
    </section>
  );
}

function hasPublicDocuments(site: SiteContent): boolean {
  return [site.resumeKey, site.profilePhotoKey, site.passportPhotoKey].some((key) => {
    const url = mediaUrl(key);
    return key !== undefined && url !== null && !isPlaceholderMedia(key, url);
  });
}

export function PublicSite() {
  const query = useAsync(loadPublicSiteContent, []);
  const saved = query.status === "success" ? query.data : null;
  const site = saved?.site ?? null;
  const { path, activeId, navigate, navigateToSection } = useBookRoute();
  const isHome = path === "/";
  const isDocumentsPage = path === "/documents";
  const isPhotosPage = path === "/photos";
  const isKnownPage = isHome || isDocumentsPage || isPhotosPage;

  useDocumentMeta(site, path, activeId);

  if (!isKnownPage) {
    return (
      <div className="book-site min-h-screen bg-background text-foreground">
        <main id="book-reading" tabIndex={-1} className="mx-auto max-w-6xl">
          <NotWritten path={path} onNavigate={navigate} />
        </main>
        <BookContents mode="detail" activeId="" onNavigate={navigateToSection} />
      </div>
    );
  }

  if (site === null) {
    let statusContent: ReactNode;
    if (query.status === "empty") {
      statusContent = (
        <PublicStatus
          title="Portfolio not published yet"
          description="No public profile has been saved. The site owner can add real profile details and records in the editor."
          action={<a href="/admin" className="btn btn-primary">Open the editor</a>}
        />
      );
    } else if (query.status === "error" && query.error !== null) {
      const setupNeeded = query.error.code === "invalid-input";
      statusContent = (
        <PublicStatus
          title={setupNeeded ? "Portfolio is not connected yet" : "The portfolio couldn’t be opened"}
          description={query.error.message}
          action={setupNeeded ? (
            <a href="/admin" className="btn btn-primary">Open the editor</a>
          ) : (
            <button type="button" onClick={query.reload} className="btn btn-primary">Try again</button>
          )}
        />
      );
    } else {
      statusContent = <PublicStatus title="Loading portfolio…" loading />;
    }

    if (isHome) return statusContent;
    return (
      <div className="book-site min-h-screen bg-background text-foreground">
        {statusContent}
        <BookContents mode="detail" activeId={activeId} onNavigate={navigateToSection} />
      </div>
    );
  }

  const photoSite: PhotoGallerySite = {
    images: site.images,
    profilePhotoKey: site.profilePhotoKey,
    passportPhotoKey: site.passportPhotoKey,
  };

  return (
    <div className="book-site min-h-screen overflow-x-clip bg-background text-foreground">
      <a
        href="#book-reading"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to main content
      </a>

      <div className="book-layout mx-auto max-w-[96rem] lg:pr-[19rem]">
        <header id="top" className="mx-auto flex max-w-6xl items-center justify-between px-6 pt-5 sm:px-10 lg:px-14">
          <a
            href="/#profile"
            onClick={(event) => {
              event.preventDefault();
              navigateToSection("profile");
            }}
            className="group inline-flex min-h-11 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="grid size-9 place-items-center rounded-full border border-border text-xs font-serif font-semibold">S.</span>
            <span>
              <span className="block text-xs uppercase tracking-[0.14em] text-muted-foreground">Portfolio and records</span>
            </span>
          </a>
          <ThemeToggle />
        </header>

        <main id="book-reading" tabIndex={-1} className="book-reading relative mx-auto mt-3 max-w-6xl">
          {isHome ? (
            <>
              <p className="sr-only" aria-live="polite" aria-atomic="true">
                {SECTION_TITLES[activeId] ?? "Profile"}
              </p>
              <div id="profile" className="scroll-mt-24">
                <Hero site={site} />
              </div>
              <Suspense fallback={<p role="status" className="container-page py-8 text-sm text-muted-foreground">Loading records…</p>}>
                <HomeSections site={site} />
              </Suspense>
              <ExperienceSection entries={site.experience} />
            </>
          ) : isDocumentsPage ? (
            <>
              <ChapterMarker number="02" note="Documents and portraits" />
              {hasPublicDocuments(site)
                ? (
                  <Suspense fallback={<p role="status" className="container-page py-16 text-sm text-muted-foreground">Loading documents…</p>}>
                    <RecordsSection site={site} />
                  </Suspense>
                )
                : <EmptyDocuments />}
            </>
          ) : (
            <>
              <ChapterMarker number="03" note="Portfolio photographs" />
              <Suspense fallback={<p role="status" className="container-page py-16 text-sm text-muted-foreground">Loading photos…</p>}>
                <GalleryChapter site={photoSite} />
              </Suspense>
            </>
          )}
        </main>

      </div>
      <Footer site={site} />
      <BookContents
        mode={isHome ? "home" : "detail"}
        activeId={activeId}
        onNavigate={navigateToSection}
      />
    </div>
  );
}
