import { Download, FileText } from "lucide-react";

import { CvPreview } from "./CvPreview";

export interface PublicDocument {
  id: string;
  title: string;
  detail: string;
  previewUrl: string;
  downloadUrl: string;
}

export function DocumentCard({ document, nested = false }: { document: PublicDocument; nested?: boolean }) {
  const Heading = nested ? "h3" : "h2";
  return (
    <article className="panel flex min-h-48 flex-col justify-between p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-muted/70 text-foreground">
          <FileText aria-hidden="true" className="size-5" strokeWidth={1.7} />
        </span>
        <div className="min-w-0">
          <Heading className="text-base font-semibold">{document.title}</Heading>
          <p className="mt-1 text-sm text-muted-foreground">{document.detail}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <CvPreview title={document.title} previewUrl={document.previewUrl} downloadUrl={document.downloadUrl} />
        <a href={document.downloadUrl} download target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <Download aria-hidden="true" className="size-4" />
          Download {document.title}
        </a>
      </div>
    </article>
  );
}
