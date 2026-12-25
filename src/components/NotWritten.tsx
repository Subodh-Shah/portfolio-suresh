import { ArrowLeft, BookOpen } from "lucide-react";

interface NotWrittenProps {
  path: string;
  onNavigate: (path: string) => void;
}

export function NotWritten({ path, onNavigate }: NotWrittenProps) {
  return (
    <section className="book-not-written mx-auto max-w-3xl px-6 py-16 sm:px-10 sm:py-24">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Uncatalogued chapter
      </p>
      <div className="mt-7 border-y border-border py-12 sm:py-16">
        <p className="font-serif text-[clamp(3.5rem,11vw,7rem)] leading-[0.9] tracking-[-0.06em] text-foreground/15">
          —
        </p>
        <h1 className="mt-4 font-serif text-[clamp(2.5rem,7vw,5rem)] font-semibold leading-none tracking-[-0.045em]">
          Not Written
        </h1>
        <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
          This page hasn’t found its way into the book yet. The chapter is still
          unwritten, but the rest of the story is here.
        </p>
      </div>
      <p className="mt-4 break-all font-mono text-xs text-muted-foreground">{path}</p>
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="btn btn-secondary mt-8"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Return to the opening
      </button>
      <BookOpen aria-hidden="true" className="pointer-events-none absolute right-8 bottom-8 size-24 text-foreground/[0.04] sm:right-16 sm:bottom-14 sm:size-36" strokeWidth={0.8} />
    </section>
  );
}
