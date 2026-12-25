import type { SiteContent } from "../types/site";
import { isPlaceholderMedia, mediaDownloadUrl, mediaUrl } from "../utils/media";
import { DocumentCard } from "./DocumentCard";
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

      <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
        <DocumentCard document={{
          id: "cv",
          title: "CV",
          detail: "PDF document",
          previewUrl: resumeUrl,
          downloadUrl: mediaDownloadUrl(site.resumeKey) ?? resumeUrl,
        }} />
      </div>
      <DownloadLocationHelp />
    </section>
  );
}
