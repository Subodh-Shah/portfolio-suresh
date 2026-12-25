import { MapPin } from "lucide-react";

export function DownloadLocationHelp() {
  return (
    <details className="mt-5 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium text-foreground marker:content-none">
        <MapPin aria-hidden="true" className="size-4 text-accent" />
        Where downloads are saved
      </summary>
      <div className="mt-2 border-t border-border/80 pt-3 text-sm leading-relaxed text-muted-foreground">
        <ul className="space-y-2">
          <li><strong className="font-medium text-foreground">Android:</strong> Usually the Downloads folder in Files or My Files. Your browser may ask where to save the file.</li>
          <li><strong className="font-medium text-foreground">iPhone and iPad:</strong> Safari usually saves to Files → Downloads, though iOS may offer an open or save prompt.</li>
          <li><strong className="font-medium text-foreground">Computer:</strong> Usually the browser’s Downloads folder, unless its settings ask where to save each file.</li>
        </ul>
        <p className="mt-3">The browser and device choose the exact location. This site can’t force a folder. The download button starts a browser download; use the browser’s Downloads view if the file is not shown immediately.</p>
      </div>
    </details>
  );
}
