import { Download, FileText, ImageDown } from "lucide-react";

import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";

interface RecordsSectionProps {
  site: SiteContent;
}

export function RecordsSection({ site }: RecordsSectionProps) {
  const resumeUrl = mediaUrl(site.resumeKey);
  const profilePhotoUrl = mediaUrl(site.profilePhotoKey);
  const passportPhotoUrl = mediaUrl(site.passportPhotoKey);

  if (resumeUrl === null && profilePhotoUrl === null && passportPhotoUrl === null) {
    return null;
  }

  return (
    <section
      id="records"
      aria-labelledby="records-heading"
      className="container-page pb-20 sm:pb-24"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Personal files
        </p>
        <h2
          id="records-heading"
          className="mt-2 font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
        >
          Records and downloads
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Keep useful documents close at hand. Download a copy for applications,
          printing, or sharing.
        </p>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {resumeUrl !== null && (
          <article className="panel order-3 flex min-h-48 flex-col justify-between p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-muted/70 text-foreground">
                <FileText aria-hidden="true" className="size-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-semibold">CV or resume</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  PDF document
                </p>
              </div>
            </div>
            <a
              href={resumeUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary mt-6 w-full justify-center sm:w-auto sm:self-start"
            >
              <Download aria-hidden="true" className="size-4" />
              Download CV
              <span className="sr-only"> (opens in a new tab if download is unavailable)</span>
            </a>
          </article>
        )}

        {profilePhotoUrl !== null && (
          <article className="panel order-1 flex min-h-48 items-center gap-5 p-5 sm:p-6">
            <a
              href={profilePhotoUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download profile photo"
              className="block w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-24"
            >
              <img
                src={profilePhotoUrl}
                alt="Profile photo preview"
                loading="lazy"
                decoding="async"
                className="aspect-[3/4] h-full w-full object-cover"
              />
            </a>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                <ImageDown aria-hidden="true" className="size-4" />
                Portfolio photo
              </div>
              <h3 className="mt-2 text-base font-semibold">Profile photo</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The portrait shown in the portfolio.
              </p>
              <a
                href={profilePhotoUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Download aria-hidden="true" className="size-4" />
                Download photo
              </a>
            </div>
          </article>
        )}

        {passportPhotoUrl !== null && (
          <article className="panel order-2 flex min-h-48 items-center gap-5 p-5 sm:p-6">
            <a
              href={passportPhotoUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download passport-size photo"
              className="block w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-24"
            >
              <img
                src={passportPhotoUrl}
                alt="Passport-size photo preview"
                loading="lazy"
                decoding="async"
                className="aspect-[7/9] h-full w-full object-cover"
              />
            </a>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                <ImageDown aria-hidden="true" className="size-4" />
                Photo record
              </div>
              <h3 className="mt-2 text-base font-semibold">Passport-size photo</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Preview, save, or print this separate photo.
              </p>
              <a
                href={passportPhotoUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Download aria-hidden="true" className="size-4" />
                Download photo
              </a>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
