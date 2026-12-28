import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, FolderLock, Settings2, X } from "lucide-react";

interface BookContentsProps {
  mode: "home" | "detail";
  activeId: string;
  onNavigate: (id: string) => void;
}

const CHAPTERS = [
  {
    id: "profile",
    href: "#profile",
    folio: "01",
    title: "Profile",
    note: "Introduction and contact",
  },
  {
    id: "documents",
    href: "#documents",
    folio: "02",
    title: "Documents",
    note: "Public downloads",
  },
  {
    id: "photos",
    href: "#photos",
    folio: "03",
    title: "Photos",
    note: "Portfolio and portrait photos",
  },
  {
    id: "experience",
    href: "#experience",
    folio: "04",
    title: "Experience",
    note: "A record of the journey",
  },
] as const;

function CollectionLinks() {
  const links = [
    { href: "/secret-files", label: "Secret files", icon: FolderLock },
    { href: "/admin", label: "Admin", icon: Settings2 },
  ];

  return (
    <ul aria-label="Collection and administration" className="mt-3 space-y-0.5 border-t border-border/70 pt-2">
      {links.map(({ href, label, icon: Icon }) => {
        const active = window.location.pathname.replace(/\/+$/, "") === href;
        return (
          <li key={href}>
            <a
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-accent/10 text-accent" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function BookContents({ mode, activeId, onNavigate }: BookContentsProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const desktopAsideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const currentChapter = CHAPTERS.find((chapter) => chapter.id === activeId);

  useEffect(() => {
    if (wasOpenRef.current && !open) triggerRef.current?.focus();
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    let frame = 0;
    const updateFooterClearance = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const footer = document.querySelector<HTMLElement>("[data-site-footer]");
        const footerTop = footer?.getBoundingClientRect().top;
        const viewportHeight = window.innerHeight;
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        const aside = desktopAsideRef.current;
        const trigger = triggerRef.current;

        if (aside) {
          if (!isDesktop || footerTop === undefined || footerTop >= viewportHeight) {
            aside.style.removeProperty("top");
            aside.style.removeProperty("visibility");
          } else {
            const gap = 16;
            const panelHeight = aside.offsetHeight;
            if (footerTop < panelHeight + gap * 2) {
              aside.style.visibility = "hidden";
            } else {
              const preferredCenter = viewportHeight * 0.5;
              const highestSafeCenter = footerTop - panelHeight / 2 - gap;
              aside.style.top = `${Math.min(preferredCenter, highestSafeCenter)}px`;
              aside.style.removeProperty("visibility");
            }
          }
        }

        if (trigger) {
          if (isDesktop || footerTop === undefined || footerTop >= viewportHeight) {
            trigger.style.removeProperty("bottom");
            trigger.style.removeProperty("visibility");
          } else if (footerTop < trigger.offsetHeight + 16) {
            trigger.style.visibility = "hidden";
          } else {
            trigger.style.bottom = `${viewportHeight - footerTop + 16}px`;
            trigger.style.removeProperty("visibility");
          }
        }
      });
    };

    updateFooterClearance();
    window.addEventListener("scroll", updateFooterClearance, { passive: true });
    window.addEventListener("resize", updateFooterClearance);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateFooterClearance);
      window.removeEventListener("resize", updateFooterClearance);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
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

  function navigate(id: string) {
    setOpen(false);
    onNavigate(id);
  }

  function chapterList(compact = false) {
    return (
      <ol className="mt-5 space-y-1" aria-label="Portfolio sections">
        {CHAPTERS.map((chapter) => {
          const isActive = chapter.id === activeId;
          return (
            <li key={chapter.id}>
              <a
                href={chapter.href}
                aria-current={isActive ? "location" : undefined}
                onClick={(event) => {
                  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  navigate(chapter.id);
                }}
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
              </a>
            </li>
          );
        })}
      </ol>
    );
  }

  function detailLinks() {
    return (
      <ul className="mt-5 space-y-1" aria-label="Page links">
        <li>
          <a
            href="/"
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigate("profile");
            }}
            className="group flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <ArrowLeft aria-hidden="true" className="size-4 shrink-0 text-accent" />
            Back to Home
          </a>
        </li>
      </ul>
    );
  }

  const heading = mode === "home" ? "Index" : "Navigation";
  const sectionContent = mode === "home" ? chapterList() : detailLinks();
  const compactSectionContent = mode === "home" ? chapterList(true) : detailLinks();

  return (
    <>
      <aside
        ref={desktopAsideRef}
        aria-label={mode === "home" ? "Portfolio Index" : "Page navigation"}
        className="fixed right-5 top-1/2 z-30 hidden w-[15.5rem] -translate-y-1/2 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-xl shadow-foreground/5 backdrop-blur-md lg:block"
      >
        <div className="flex items-center gap-2 border-b border-border/70 px-2 pb-3">
          <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" strokeWidth={1.7} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Portfolio
            </p>
            <h2 className="font-serif text-lg font-semibold leading-tight">{heading}</h2>
          </div>
        </div>
        <nav aria-label={mode === "home" ? "Portfolio Index" : "Page navigation"}>
          {sectionContent}
        </nav>
        {mode === "home" && (
          <p className="mt-3 border-t border-border/70 px-2 pt-3 font-serif text-xs italic text-muted-foreground">
            {CHAPTERS.length} sections
          </p>
        )}
        <CollectionLinks />
      </aside>

      <button
        ref={triggerRef}
        type="button"
        aria-label={mode === "home"
          ? `Open Index, current section: ${currentChapter?.title ?? "Profile"}`
          : "Open page navigation"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="book-contents-sheet"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-lg shadow-foreground/10 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:hidden"
      >
        <BookOpen aria-hidden="true" className="size-4" strokeWidth={1.7} />
        <span className="max-w-32 truncate">
          {mode === "home" ? currentChapter?.title ?? "Index" : "Back to Home"}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close contents"
            className="absolute inset-0 cursor-default bg-foreground/35 backdrop-blur-[2px]"
            onClick={() => {
              setOpen(false);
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
                  Portfolio
                </p>
                <h2 id="book-contents-heading" className="mt-1 font-serif text-2xl font-semibold">
                  {heading}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close contents"
                onClick={() => {
                  setOpen(false);
                }}
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="size-5" strokeWidth={1.7} />
              </button>
            </div>
            <nav aria-label={mode === "home" ? "Portfolio Index" : "Page navigation"}>
              {compactSectionContent}
            </nav>
            <CollectionLinks />
          </section>
        </div>
      )}
    </>
  );
}
