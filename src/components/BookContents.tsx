import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Settings2, X } from "lucide-react";

interface BookContentsProps {
  activePath: string;
  onNavigate: (path: string) => void;
}

const CHAPTERS = [
  {
    path: "/",
    folio: "01",
    title: "Profile",
    note: "Introduction and contact",
  },
  {
    path: "/records",
    folio: "02",
    title: "Documents",
    note: "Public downloads",
  },
  {
    path: "/gallery",
    folio: "03",
    title: "Photos",
    note: "Portfolio and portrait photos",
  },
  {
    path: "/experience",
    folio: "04",
    title: "Experience",
    note: "A record of the journey",
  },
] as const;

function normalizePath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

export function BookContents({ activePath, onNavigate }: BookContentsProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const active = activePath === "" ? "" : normalizePath(activePath);
  const currentChapter = CHAPTERS.find((chapter) => chapter.path === active);

  useEffect(() => {
    if (!open) return;

    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;
      const panel = document.getElementById("book-contents-sheet");
      const focusable = panel?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function navigate(path: string) {
    setOpen(false);
    onNavigate(path);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function chapterList(compact = false) {
    return (
      <ol className="mt-5 space-y-1" aria-label="Portfolio sections">
        {CHAPTERS.map((chapter) => {
          const isActive = chapter.path === active;
          return (
            <li key={chapter.path}>
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => navigate(chapter.path)}
                className={`group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                  isActive
                    ? "bg-accent/10 text-accent"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                <span
                  className={`w-7 shrink-0 font-mono text-xs tabular-nums ${isActive ? "text-accent" : "text-muted-foreground/70"}`}
                  aria-hidden="true"
                >
                  {chapter.folio}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                      <span className="min-w-0 font-serif text-[0.92rem] font-semibold leading-tight">
                      {chapter.title}
                    </span>
                    {isActive && (
                      <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    )}
                  </span>
                  {!compact && (
                    <span className="mt-1 block truncate text-xs leading-tight text-muted-foreground">
                      {chapter.note}
                    </span>
                  )}
                </span>
                {compact && isActive && (
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <>
      <aside
        aria-label="Portfolio contents"
        className="fixed right-5 top-1/2 z-30 hidden w-[15.5rem] -translate-y-1/2 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-xl shadow-foreground/5 backdrop-blur-md lg:block"
      >
        <div className="flex items-center gap-2 border-b border-border/70 px-2 pb-3">
          <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" strokeWidth={1.7} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Navigate
            </p>
            <h2 className="font-serif text-lg font-semibold leading-tight">Contents</h2>
          </div>
        </div>
        {chapterList()}
        <p className="mt-3 border-t border-border/70 px-2 pt-3 font-serif text-xs italic text-muted-foreground">
          {CHAPTERS.length} sections
        </p>
        <a href="/admin" className="btn btn-secondary mt-3 w-full justify-center">
          <Settings2 aria-hidden="true" className="size-4" />
          Admin
        </a>
      </aside>

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="book-contents-sheet"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-lg shadow-foreground/10 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:hidden"
      >
        <BookOpen aria-hidden="true" className="size-4" strokeWidth={1.7} />
        <span className="max-w-32 truncate">{currentChapter?.title ?? "Contents"}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close contents"
            className="absolute inset-0 cursor-default bg-foreground/35 backdrop-blur-[2px]"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
          />
          <section
            id="book-contents-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="book-contents-heading"
            className="absolute right-0 bottom-0 left-0 max-h-[min(78vh,38rem)] overflow-y-auto rounded-t-[1.5rem] border border-border bg-card px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/20"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden="true" />
            <div className="flex items-start justify-between border-b border-border/70 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Portfolio sections
                </p>
                <h2 id="book-contents-heading" className="mt-1 font-serif text-2xl font-semibold">
                  Contents
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close contents"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="size-5" strokeWidth={1.7} />
              </button>
            </div>
            {chapterList(true)}
            <a href="/admin" className="btn btn-secondary mt-3 w-full justify-center">
              <Settings2 aria-hidden="true" className="size-4" />
              Admin
            </a>
          </section>
        </div>
      )}
    </>
  );
}
