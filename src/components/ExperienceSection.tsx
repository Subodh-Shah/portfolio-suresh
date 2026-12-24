import { ArrowUpRight } from "lucide-react";

import type { ExperienceEntry } from "../types/site";

interface ExperienceSectionProps {
  entries: ExperienceEntry[];
}

export function ExperienceSection({ entries }: ExperienceSectionProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="container-page pb-20 sm:pb-28"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2
          id="experience-heading"
          className="font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold lowercase leading-tight tracking-[-0.02em]"
        >
          experience
        </h2>
        {entries.length > 0 && (
          <p className="shrink-0 text-sm text-muted-foreground tabular-nums">
            {entries.length} {entries.length === 1 ? "role" : "roles"}
          </p>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
          No experience added yet.
        </p>
      ) : (
        <ol role="list" className="mt-7 border-t border-border sm:mt-8">
          {entries.map((entry) => {
            const period = [entry.start.trim(), entry.end.trim()]
              .filter(Boolean)
              .join(" — ");

            return (
              <li key={entry.id} className="border-b border-border">
                <article className="grid gap-2 py-7 sm:py-8 md:grid-cols-[9.5rem_minmax(0,1fr)] md:gap-8">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground md:flex-col md:items-start md:gap-1 md:pt-0.5">
                    {period !== "" && (
                      <span className="whitespace-nowrap tabular-nums">
                        {period}
                      </span>
                    )}
                    {entry.location !== undefined &&
                      entry.location.trim() !== "" && (
                        <span className="break-words">{entry.location}</span>
                      )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="break-words text-[1.0625rem] font-semibold leading-snug text-foreground">
                      {entry.role}
                    </h3>

                    <p className="mt-0.5 break-words text-sm text-muted-foreground">
                      {entry.organizationUrl !== undefined &&
                      entry.organizationUrl.trim() !== "" ? (
                        <a
                          href={entry.organizationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          {entry.organization}
                          <ArrowUpRight
                            aria-hidden="true"
                            className="size-3.5"
                            strokeWidth={1.75}
                          />
                          <span className="sr-only">
                            {" "}
                            (opens in a new tab)
                          </span>
                        </a>
                      ) : (
                        entry.organization
                      )}
                    </p>

                    {entry.summary !== undefined &&
                      entry.summary.trim() !== "" && (
                        <p className="mt-3 max-w-2xl break-words text-[0.9375rem] leading-relaxed text-foreground/80">
                          {entry.summary}
                        </p>
                      )}

                    {entry.highlights !== undefined &&
                      entry.highlights.length > 0 && (
                        <ul
                          role="list"
                          className="mt-3 max-w-2xl space-y-1.5 text-[0.9375rem] leading-relaxed text-foreground/80"
                        >
                          {entry.highlights.map((highlight, index) => (
                            <li
                              key={`${entry.id}-highlight-${index}`}
                              className="flex gap-2.5"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-[0.55rem] size-1 shrink-0 rounded-full bg-muted-foreground"
                              />
                              <span className="break-words">{highlight}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                    {entry.tags !== undefined && entry.tags.length > 0 && (
                      <ul
                        role="list"
                        aria-label="Technologies"
                        className="mt-4 flex flex-wrap gap-1.5"
                      >
                        {entry.tags.map((tag, index) => (
                          <li
                            key={`${entry.id}-tag-${index}`}
                            className="max-w-full break-words rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground"
                          >
                            {tag}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
