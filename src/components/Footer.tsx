import { useEffect, useState } from "react";
import { ArrowUp, Mail } from "lucide-react";

import type { SiteContent } from "../types/site";
import { SocialIcon } from "./SocialIcon";

interface FooterProps {
  site: SiteContent;
}

export function Footer({ site }: FooterProps) {
  const [showBackToTop, setShowBackToTop] = useState(false);
  const year = new Date().getFullYear();
  const displayName = site.name.trim() || "Portfolio";
  const email = site.email?.trim() ?? "";

  useEffect(() => {
    const updateVisibility = () => setShowBackToTop(window.scrollY > 320);

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <>
      <footer data-site-footer className="mt-14 w-full border-t border-border bg-muted/25 sm:mt-20">
        <div className="book-layout mx-auto max-w-[96rem] lg:pr-[19rem]">
          <div className="container-page py-7 sm:py-9">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-accent/25 bg-card font-serif text-sm font-semibold text-accent">
                  {displayName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="break-words font-serif text-lg font-semibold leading-tight tracking-tight text-foreground sm:text-xl">
                    {displayName}
                  </p>
                  {site.footerNote?.trim() && (
                    <p className="mt-1 max-w-md break-words text-sm leading-relaxed text-muted-foreground">
                      {site.footerNote.trim()}
                    </p>
                  )}
                </div>
              </div>

              {(email || site.socials.length > 0) && (
                <ul
                  aria-label="Email and social links"
                  className="footer-link-list flex min-w-0 flex-col gap-2 md:grid md:grid-flow-col md:grid-rows-[repeat(3,auto)] md:gap-x-8 md:gap-y-1"
                >
                  {email && (
                    <li>
                      <a
                        href={`mailto:${email}`}
                        aria-label={`Email ${displayName}`}
                        className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Mail aria-hidden="true" className="size-4 text-accent" strokeWidth={1.8} />
                        Email
                      </a>
                    </li>
                  )}
                  {site.socials.map((social, index) => (
                    <li key={`${social.label}-${index}`} className="footer-social-item">
                      <a
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${social.label} (opens in a new tab)`}
                        title={social.label}
                        className="inline-flex min-h-9 max-w-48 items-center gap-2 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <SocialIcon label={social.label} href={social.href} className="size-4 shrink-0 text-accent" />
                        <span className="truncate">{social.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-6 border-t border-border/80 px-12 pt-4 text-center text-xs text-muted-foreground sm:mt-7 sm:px-0">
              <p className="break-words">© {year} {displayName}</p>
            </div>
          </div>
        </div>
      </footer>

      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          className="fixed bottom-5 left-5 right-auto z-40 grid size-12 place-items-center rounded-full border border-border bg-card text-foreground shadow-lg shadow-black/10 transition-colors hover:border-accent/50 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ArrowUp aria-hidden="true" className="size-5 text-accent" strokeWidth={1.9} />
        </button>
      )}
    </>
  );
}
