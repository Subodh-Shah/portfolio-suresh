import { ArrowUpRight, Briefcase, CalendarDays, MapPin } from "lucide-react";

import type { ExperienceEntry } from "../types/site";

interface ExperienceSectionProps {
  entries: ExperienceEntry[];
}

function Organization({ entry }: { entry: ExperienceEntry }) {
  if (!entry.organizationUrl?.trim()) return <>{entry.organization}</>;

  return (
    <a
      href={entry.organizationUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-8 items-center gap-1 rounded-sm underline decoration-border underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {entry.organization}
      <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function ExperienceCard({ entry }: { entry: ExperienceEntry }) {
  const period = [entry.start.trim(), entry.end.trim()].filter(Boolean).join(" — ");
  const location = entry.location?.trim() ?? "";
  const summary = entry.summary?.trim() ?? "";
  const highlights = entry.highlights?.filter((highlight) => highlight.trim() !== "") ?? [];
  const tags = entry.tags?.filter((tag) => tag.trim() !== "") ?? [];
  const hasDetails = summary !== "" || highlights.length > 0 || tags.length > 0;

  return (
    <li className="relative pl-7 sm:pl-9">
      <span
        aria-hidden="true"
        className="absolute top-6 left-0 z-10 size-4 rounded-full border-[3px] border-background bg-accent ring-1 ring-border sm:size-[18px]"
      />
      <article className="panel min-w-0 p-4 transition-colors duration-200 hover:border-accent/35 sm:p-5 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1">
            {period && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <CalendarDays aria-hidden="true" className="size-3.5 shrink-0 text-accent" strokeWidth={1.8} />
                <span className="break-words">{period}</span>
              </p>
            )}
            <h3 className="mt-1 break-words font-serif text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
              {entry.role}
            </h3>
            <p className="mt-1 break-words text-sm font-medium text-muted-foreground sm:text-base">
              <Organization entry={entry} />
            </p>
          </div>

          {location && (
            <p className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-accent" strokeWidth={1.8} />
              <span className="break-words">{location}</span>
            </p>
          )}
        </div>

        {hasDetails && (
          <div className="mt-4 border-t border-border/80 pt-4">
            {summary && (
              <p className="max-w-3xl break-words text-sm leading-relaxed text-foreground/85 sm:text-[0.9375rem]">
                {summary}
              </p>
            )}

            {highlights.length > 0 && (
              <ul role="list" aria-label={`Highlights for ${entry.role}`} className="mt-3 max-w-3xl space-y-2 text-sm leading-relaxed text-foreground/80">
                {highlights.map((highlight, index) => (
                  <li key={`${entry.id}-highlight-${index}`} className="flex min-w-0 gap-2.5">
                    <span aria-hidden="true" className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-accent/75" />
                    <span className="min-w-0 break-words">{highlight}</span>
                  </li>
                ))}
              </ul>
            )}

            {tags.length > 0 && (
              <ul role="list" aria-label={`Skills and tools for ${entry.role}`} className="mt-4 flex flex-wrap gap-2">
                {tags.map((tag, index) => (
                  <li
                    key={`${entry.id}-tag-${index}`}
                    className="max-w-full break-words rounded-full border border-border bg-muted/45 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </article>
    </li>
  );
}

export function ExperienceSection({ entries }: ExperienceSectionProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="container-page scroll-mt-24 pb-20 sm:pb-28"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5 sm:pb-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Career history
          </p>
          <h2
            id="experience-heading"
            className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
          >
            Experience
          </h2>
        </div>
        {entries.length > 0 && (
          <p className="inline-flex min-h-8 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground tabular-nums">
            <Briefcase aria-hidden="true" className="size-3.5 text-accent" strokeWidth={1.8} />
            {entries.length} {entries.length === 1 ? "role" : "roles"}
          </p>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="mt-6 grid min-h-48 place-items-center rounded-2xl border-2 border-dotted border-border px-6 py-10 text-center">
          <div>
            <Briefcase aria-hidden="true" className="mx-auto size-6 text-muted-foreground" strokeWidth={1.7} />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">No experience added yet.</p>
          </div>
        </div>
      ) : (
        <ol
          role="list"
          aria-label="Work experience"
          className="relative mt-6 space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-border sm:mt-7 sm:space-y-5 sm:before:left-[8px]"
        >
          {entries.map((entry) => <ExperienceCard key={entry.id} entry={entry} />)}
        </ol>
      )}
    </section>
  );
}
