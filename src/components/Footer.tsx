import { ArrowUp, Mail } from "lucide-react";

import type { SiteContent } from "../types/site";
import { SocialIcon } from "./SocialIcon";

interface FooterProps {
  site: SiteContent;
}

export function Footer({ site }: FooterProps) {
  const year = new Date().getFullYear();
  const displayName = site.name.trim() || "Portfolio";
  const email = site.email?.trim() ?? "";

  return (
    <footer className="mt-16 border-t border-border bg-muted/35 sm:mt-20">
      <div className="container-page py-9 sm:py-12">
        <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center sm:gap-12">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/25 bg-card font-serif text-sm font-semibold text-accent">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Portfolio of
              </p>
              <p className="mt-1 break-words font-serif text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {displayName}
              </p>
              {site.footerNote?.trim() && (
                <p className="mt-2 max-w-sm break-words text-sm leading-relaxed text-muted-foreground">
                  {site.footerNote.trim()}
                </p>
              )}
            </div>
          </div>

          {(email || site.socials.length > 0) && (
            <div className="min-w-0">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Get in touch
              </p>
              <ul role="list" aria-label="Contact and social links" className="flex flex-wrap gap-2">
                {email && (
                  <li>
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:border-accent/40 hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <Mail aria-hidden="true" className="size-4 text-accent" strokeWidth={1.8} />
                      Email
                    </a>
                  </li>
                )}
                {site.socials.map((social, index) => (
                  <li key={`${social.label}-${index}`}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${social.label} (opens in a new tab)`}
                      title={social.label}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:border-accent/40 hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <SocialIcon label={social.label} href={social.href} className="size-4 text-accent" />
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-border/80 pt-4 text-xs text-muted-foreground sm:mt-10 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {displayName}</p>
          <a
            href="#top"
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full px-3 font-medium text-foreground transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:self-auto"
          >
            Back to top
            <ArrowUp aria-hidden="true" className="size-3.5 text-accent" strokeWidth={1.8} />
          </a>
        </div>
      </div>
    </footer>
  );
}
