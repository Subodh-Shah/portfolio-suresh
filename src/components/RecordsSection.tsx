import type { SiteContent } from "../types/site";
import { publicDocuments } from "../utils/publicMedia";
import { DocumentCard } from "./DocumentCard";
import { DownloadLocationHelp } from "./DownloadLocationHelp";

interface RecordsSectionProps {
  site: SiteContent;
}

export function RecordsSection({ site }: RecordsSectionProps) {
  const documents = publicDocuments(site);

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

      {documents.length === 0 ? (
        <p className="mt-7 text-muted-foreground">No public downloads have been added yet.</p>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          {documents.map(document => <DocumentCard key={document.id} document={document} />)}
        </div>
      )}
      <DownloadLocationHelp />
    </section>
  );
}
