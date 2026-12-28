import { clsx } from "clsx";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { ThemeToggle } from "../components/ThemeToggle";
import { emptySite } from "../content/emptySite";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../hooks/useAuth";
import { getSiteContent } from "../services/siteService";
import type { SavedSite } from "../types/site";
import { Alert } from "./components/Alert";
import { SignOutButton } from "./components/SignOutButton";
import { BioEditor } from "./pages/BioEditor";
import { ExperienceEditor } from "./pages/ExperienceEditor";
import { ImagesEditor } from "./pages/ImagesEditor";
import { SocialsEditor } from "./pages/SocialsEditor";
import { SecretFilesPanel } from "./pages/SecretFilesPanel";
import { AccountSettings } from "./pages/AccountSettings";

const TABS = [
  { id: "bio", label: "Profile" },
  { id: "images", label: "Photos" },
  { id: "secret", label: "Secret files" },
  { id: "socials", label: "Social links" },
  { id: "experience", label: "Experience" },
  { id: "account", label: "Account" },
] as const;

type AdminTab = (typeof TABS)[number]["id"];

function subscribeToHash(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function readTabFromHash(): AdminTab {
  const hash = window.location.hash.replace(/^#/, "");
  const match = TABS.find((tab) => tab.id === hash);
  return match?.id ?? "bio";
}

function formatSavedAt(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function AdminWorkspace() {
  const { user } = useAuth();
  const tab = useSyncExternalStore(
    subscribeToHash,
    readTabFromHash,
    () => "bio",
  );

  const query = useAsync(getSiteContent, []);
  // Local override holds what was just saved so the workspace updates without
  // a refetch; null means "no override yet".
  const [edited, setEdited] = useState<{ value: SavedSite | null } | null>(null);

  const settled = query.status === "success" || query.status === "empty";
  const saved: SavedSite | null | undefined =
    edited !== null ? edited.value : settled ? (query.data ?? null) : undefined;

  const baseSite = saved?.site ?? emptySite;

  function handleSaved(next: SavedSite): void {
    setEdited({ value: next });
  }

  function handleRetry(): void {
    setEdited(null);
    query.reload();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to admin content
      </a>

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-5 sm:px-6 lg:px-8">
          <p className="flex min-w-0 items-baseline gap-2">
            <span className="font-serif text-lg font-bold leading-none tracking-tight">
              Admin<span aria-hidden="true">.</span>
            </span>
            <span className="hidden truncate text-xs text-muted-foreground sm:inline">
              {baseSite.name.trim() || "Portfolio"}
            </span>
          </p>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <a
              href="/"
              title="Preview public site"
              className="inline-flex size-11 items-center justify-center gap-1.5 rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto sm:px-3"
            >
              <ExternalLink
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.75}
              />
              <span className="sr-only sm:not-sr-only">Preview site</span>
            </a>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
      </header>

      <main id="admin-content" tabIndex={-1} className="flex-1">
        <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-6 lg:px-8 lg:py-10">
          {saved === undefined ? (
            query.status === "error" && query.error !== null ? (
              <section aria-labelledby="load-error-heading" className="panel p-6">
                <h1
                  id="load-error-heading"
                  className="font-serif text-2xl font-bold tracking-tight"
                >
                  Couldn’t load content.
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  The saved site content could not be read from Firestore.
                </p>
                <div className="mt-4">
                  <Alert tone="error">{query.error.message}</Alert>
                </div>
                <button
                  type="button"
                  className="btn btn-primary mt-5"
                  onClick={handleRetry}
                >
                  Try again
                </button>
              </section>
            ) : (
              <div
                className="panel flex items-center justify-center gap-3 p-10 text-sm text-muted-foreground"
                role="status"
                aria-live="polite"
                aria-busy="true"
              >
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                  strokeWidth={1.75}
                />
                Loading site content…
              </div>
            )
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif text-[clamp(2rem,5vw,2.75rem)] font-bold leading-tight tracking-[-0.02em]">
                    Manage portfolio
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    Edit the public portfolio. Saving publishes changes right away.
                  </p>
                </div>
                <div className="text-xs leading-relaxed text-muted-foreground sm:text-right">
                  {user?.email !== undefined && (
                    <p className="max-w-[16rem] truncate">
                      Signed in as{" "}
                      <span className="text-foreground">{user.email}</span>
                    </p>
                  )}
                  <p className="mt-1">
                    {saved?.updatedAt !== undefined && saved.updatedAt !== null
                      ? `Last saved ${formatSavedAt(saved.updatedAt)}`
                      : "No saved changes yet"}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <Alert tone="info">
                  Public portfolio changes are visible to visitors. They can read the profile
                  and download files listed under Documents, including the
                  passport-size photo and CV. Do not upload files you want to
                  keep private.
                </Alert>
              </div>

              {saved === null && (
                <div className="mt-5">
                  <Alert tone="info">
                    Nothing has been published yet. Add the real details you
                    want visitors to see, then save a section to publish them.
                  </Alert>
                </div>
              )}

              <nav aria-label="Content sections" className="mt-7">
                <ul role="list" className="flex flex-wrap gap-1.5">
                  {TABS.map((item) => {
                    const active = tab === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          aria-current={active ? "page" : undefined}
                          className={clsx(
                            "inline-flex min-h-11 items-center border-b-2 px-3 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                            active
                              ? "border-accent font-medium text-accent"
                              : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                          )}
                        >
                          {item.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="mt-5">
                {tab === "bio" && (
                  <BioEditor site={baseSite} onSaved={handleSaved} />
                )}
                {tab === "images" && (
                  <ImagesEditor site={baseSite} onSaved={handleSaved} />
                )}
                {tab === "secret" && (
                  <SecretFilesPanel />
                )}
                {tab === "account" && <AccountSettings />}
                {tab === "socials" && (
                  <SocialsEditor site={baseSite} onSaved={handleSaved} />
                )}
                {tab === "experience" && (
                  <ExperienceEditor site={baseSite} onSaved={handleSaved} />
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
