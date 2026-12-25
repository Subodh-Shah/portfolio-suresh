import { useEffect } from "react";

import { ExperienceSection } from "./components/ExperienceSection";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { PublicStatus } from "./components/PublicStatus";
import { PhotoGallery } from "./components/PhotoGallery";
import { RecordsSection } from "./components/RecordsSection";
import { starterSite } from "./content/site";
import { useAsync } from "./hooks/useAsync";
import type { SiteContent } from "./types/site";
import { mediaUrl } from "./utils/media";

async function loadPublicSiteContent() {
  // Keep Firestore and Firebase initialization out of the public entry chunk.
  const { getSiteContent } = await import("./services/siteService");
  return getSiteContent();
}

function useDocumentMeta(site: SiteContent | null): void {
  useEffect(() => {
    if (site === null) return;

    const name = site.name.trim();
    const role = site.role.trim();
    document.title = [name, role].filter(Boolean).join(" — ") || "Portfolio";

    const description = site.intro.trim();
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (meta !== null && description !== "") {
      meta.content = description;
    }
  }, [site]);
}

/**
 * Public single-page portfolio. Content is loaded from Firestore (site/public)
 * and falls back to the bundled starter content only when no document has been
 * saved yet. Load failures are shown honestly with a retry instead of silently
 * masking them.
 */
export function PublicSite() {
  const query = useAsync(loadPublicSiteContent, []);
  const saved = query.status === "success" ? query.data : null;
  const site = saved?.site ?? (query.status === "empty" ? starterSite : null);

  useDocumentMeta(site);

  if (site === null) {
    if (query.status === "error" && query.error !== null) {
      const setupNeeded = query.error.code === "invalid-input";
      return (
        <PublicStatus
          title={
            setupNeeded
              ? "Portfolio isn’t connected yet"
              : "Couldn’t load the portfolio"
          }
          description={query.error.message}
          action={
            setupNeeded ? (
              <a
                href="/admin"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-opacity duration-200 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Go to admin
              </a>
            ) : (
              <button
                type="button"
                onClick={query.reload}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-opacity duration-200 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Try again
              </button>
            )
          }
        />
      );
    }

    return <PublicStatus title="Loading portfolio…" loading />;
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to content
      </a>

      <Header
        name={site.name}
        showRecords={Boolean(
          mediaUrl(site.resumeKey) ||
            mediaUrl(site.profilePhotoKey) ||
            mediaUrl(site.passportPhotoKey),
        )}
        showPhotos={site.images.some((image) => mediaUrl(image.key) !== null)}
      />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <Hero site={site} />
        <RecordsSection site={site} />
        <PhotoGallery
          images={site.profilePhotoKey === undefined ? site.images.slice(1) : site.images}
        />
        <ExperienceSection entries={site.experience} />
      </main>

      <Footer site={site} />
    </div>
  );
}
