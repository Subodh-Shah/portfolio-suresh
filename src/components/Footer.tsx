import { ArrowUp } from "lucide-react";

import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";

interface FooterProps {
  site: SiteContent;
}

const FOOTER_LINK_CLASS =
  "inline-flex min-h-10 items-center rounded-sm text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function Footer({ site }: FooterProps) {
  const year = new Date().getFullYear();
  const displayName = site.name.trim() === "" ? "Portfolio" : site.name.trim();
  const resumeUrl = mediaUrl(site.resumeKey);
  const hasRecords =
    resumeUrl !== null ||
    mediaUrl(site.profilePhotoKey) !== null ||
    mediaUrl(site.passportPhotoKey) !== null;
  const hasPhotos = site.images.some((image) => mediaUrl(image.key) !== null);

  return (
    <footer className="border-t border-border">
      <div className="container-page py-10 sm:py-12">
        <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-12">
          <div className="min-w-0">
            <p className="font-serif text-lg font-bold tracking-tight">
              {displayName}
            </p>
            {site.footerNote !== undefined && site.footerNote.trim() !== "" && (
              <p className="mt-1.5 max-w-xs break-words text-sm leading-relaxed text-muted-foreground">
                {site.footerNote}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-12 gap-y-4 sm:gap-x-16">
            <nav aria-label="Footer">
              <ul role="list" className="grid gap-0.5">
                <li>
                  <a href="#bio" className={FOOTER_LINK_CLASS}>
                    Profile
                  </a>
                </li>
                {hasRecords && (
                  <li>
                    <a href="#records" className={FOOTER_LINK_CLASS}>
                      Records
                    </a>
                  </li>
                )}
                {hasPhotos && (
                  <li>
                    <a href="#photos" className={FOOTER_LINK_CLASS}>
                      Photos
                    </a>
                  </li>
                )}
                <li>
                  <a href="#experience" className={FOOTER_LINK_CLASS}>
                    Experience
                  </a>
                </li>
                {resumeUrl !== null && (
                  <li>
                    <a
                      href={resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={FOOTER_LINK_CLASS}
                    >
                      CV / Resume
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                )}
              </ul>
            </nav>

            {site.socials.length > 0 && (
              <ul role="list" aria-label="Social links" className="grid gap-0.5">
                {site.socials.map((social, index) => (
                  <li key={`${social.label}-${index}`}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={FOOTER_LINK_CLASS}
                    >
                      {social.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-1 border-t border-border/70 pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {displayName}
          </p>
          <div className="flex items-center gap-5">
            <a
              href="/admin"
              className="inline-flex min-h-10 items-center rounded-sm transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Admin
            </a>
            <a
              href="#bio"
              className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-sm transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:self-auto"
            >
              Back to top
              <ArrowUp
                aria-hidden="true"
                className="size-3.5"
                strokeWidth={1.75}
              />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
