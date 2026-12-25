import { Download, FileText } from "lucide-react";

import type { SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "../utils/media";
import { CvPreview } from "./CvPreview";
import { DownloadLocationHelp } from "./DownloadLocationHelp";

interface RecordsSectionProps {
  site: SiteContent;
}

export function RecordsSection({ site }: RecordsSectionProps) {
  const publicMediaUrl = (key: string | undefined) => {
    const url = mediaUrl(key);
    return key && url && !isPlaceholderMedia(key, url) ? url : null;
  };
  const resumeUrl = publicMediaUrl(site.resumeKey);

  if (resumeUrl === null) return null;

  return (
    <section
      id="records"
      aria-labelledby="records-heading"
      className="container-page pb-20 sm:pb-24"
    >
      <div className="max-w-2xl">
        <h1
          id="records-heading"
          className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
        >
          Documents
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Everything here is public and downloadable. Keep private records out
          of this portfolio.
        </p>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 sm:gap-5">
        {resumeUrl !== null && (
          <article className="panel order-3 flex min-h-48 flex-col justify-between p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-muted/70 text-foreground">
                <FileText aria-hidden="true" className="size-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold">CV (PDF)</h2>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <CvPreview
                previewUrl={resumeUrl}
                downloadUrl={mediaDownloadUrl(site.resumeKey) ?? resumeUrl}
              />
              <a
                href={mediaDownloadUrl(site.resumeKey) ?? resumeUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary w-full justify-center sm:w-auto"
              >
                <Download aria-hidden="true" className="size-4" />
                Download CV
                <span className="sr-only"> (opens in a new tab if download is unavailable)</span>
              </a>
            </div>
          </article>
        )}

      </div>
      <DownloadLocationHelp />
    </section>
  );
}
