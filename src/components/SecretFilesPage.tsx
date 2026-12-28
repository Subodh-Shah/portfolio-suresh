import { Download, FileText, Image as ImageIcon, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "../hooks/useAuth";
import { BookContents } from "./BookContents";
import { PrivateFilePreview } from "./PrivateFilePreview";
import { ThemeToggle } from "./ThemeToggle";

interface PrivateFile {
  id: string;
  filename: string;
  contentType: string;
  thumbnailUrl: string | null;
  downloadUrl: string;
}

async function authorizedFetch(url: string, token: string): Promise<Response> {
  return fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
}

export function SecretFilesPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState<PrivateFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const token = await user?.getIdToken();
        if (!token) throw new Error("Sign in again to view private files.");
        const response = await authorizedFetch("/api/private-files", token);
        if (!response.ok) throw new Error(response.status === 403 ? "Your account is not authorized to view private files." : "Private files could not be loaded. Try again.");
        const result = await response.json() as { files?: PrivateFile[] };
        if (!cancelled) setFiles(Array.isArray(result.files) ? result.files : []);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Private files could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [user]);

  async function download(file: PrivateFile): Promise<void> {
    setDownloading(file.id);
    setError("");
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error("Sign in again to download this file.");
      const response = await authorizedFetch(file.downloadUrl, token);
      if (!response.ok) throw new Error("The original file could not be downloaded.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = file.filename;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The original file could not be downloaded.");
    } finally {
      setDownloading(null);
    }
  }

  useEffect(() => { document.title = "Secret files — Portfolio"; }, []);

  return (
    <div className="book-site min-h-screen overflow-x-clip bg-background text-foreground">
      <a href="#book-reading" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground">Skip to main content</a>
      <div className="book-layout mx-auto max-w-[96rem] lg:pr-[19rem]">
        <header id="top" className="mx-auto flex max-w-6xl items-center justify-between px-6 pt-5 sm:px-10 lg:px-14">
          <a href="/" className="group inline-flex min-h-11 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-9 place-items-center rounded-full border border-border font-serif text-xs font-semibold">S.</span>
            <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Portfolio and records</span>
          </a>
          <ThemeToggle />
        </header>
        <main id="book-reading" tabIndex={-1} className="book-reading relative mx-auto mt-3 max-w-6xl">
          <div id="main-content" className="container-page pt-12 pb-16 sm:pt-16">
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground"><span aria-hidden="true" className="h-px w-10 bg-accent" />Private collection</p>
            <h1 className="mt-3 font-serif text-[clamp(2.5rem,7vw,4rem)] font-bold leading-tight tracking-tight">Secret files</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">Private records available to verified administrators.</p>
            <section aria-labelledby="collection-heading" className="panel mt-9 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
            <h2 id="collection-heading" className="font-serif text-xl font-semibold">Collection</h2>
            {!loading && <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">{files.length} {files.length === 1 ? "file" : "files"}</span>}
          </div>
          {loading ? (
            <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-muted-foreground" role="status"><LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Loading private files…</div>
          ) : error ? (
            <div className="px-6 py-10 text-center"><p role="alert" className="text-sm text-destructive">{error}</p><button type="button" className="btn btn-secondary mt-4" onClick={() => window.location.reload()}>Try again</button></div>
          ) : files.length === 0 ? (
            <div className="flex min-h-52 flex-col items-center justify-center px-6 py-10 text-center"><span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><FileText aria-hidden="true" className="size-6" /></span><h3 className="mt-4 font-serif text-xl font-semibold">No files available</h3><p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">No private files are configured in the collection.</p></div>
          ) : (
            <ul aria-label="Private files" className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
              {files.map((file) => (
                <li key={file.id} className="overflow-hidden rounded-xl border border-border bg-background">
                  <div className="grid aspect-[4/3] place-items-center overflow-hidden bg-muted">
                    {file.thumbnailUrl ? <img src={file.thumbnailUrl} alt={`Preview of ${file.filename}`} loading="lazy" className="h-full w-full object-contain" /> : <ImageIcon aria-hidden="true" className="size-8 text-muted-foreground" />}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium" title={file.filename}>{file.filename}</p>
                    <PrivateFilePreview file={file} />
                    <button type="button" className="btn btn-secondary mt-2 w-full" disabled={downloading === file.id} onClick={() => { void download(file); }}>
                      {downloading === file.id ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Download aria-hidden="true" className="size-4" />}
                      {downloading === file.id ? "Downloading…" : "Download original"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
            </section>
          </div>
        </main>
      </div>
      <BookContents mode="detail" activeId="" onNavigate={() => window.location.assign("/")} />
    </div>
  );
}
