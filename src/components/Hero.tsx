import { ArrowRight, ArrowUpRight, Download } from "lucide-react";

import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";
import { HeroImageStack } from "./HeroImageStack";

interface HeroProps {
  site: SiteContent;
}

export function Hero({ site }: HeroProps) {
  const firstName = site.name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const greeting = firstName === "" ? "hi there." : `hi ${firstName} here.`;
  const roleLine = [
    site.role.trim(),
    site.location.trim() === "" ? "" : `from ${site.location.trim()}`,
  ]
    .filter(Boolean)
    .join(" ");
  const email = site.email?.trim() ?? "";
  const resumeUrl = mediaUrl(site.resumeKey);
  const portfolioImages = site.profilePhotoKey
    ? [
        { key: site.profilePhotoKey, alt: `Portrait of ${site.name}` },
        ...site.images,
      ]
    : site.images;
  const hasImages = portfolioImages.some((image) => mediaUrl(image.key) !== null);
  const hasActions = email !== "" || resumeUrl !== null;
  const hasSocials = site.socials.length > 0;

  return (
    <section
      id="bio"
      aria-labelledby="hero-heading"
      className="container-page overflow-x-clip pt-12 pb-16 sm:pt-20 sm:pb-24 md:pt-24 md:pb-28"
    >
      <div
        className={
          hasImages
            ? "grid items-center gap-12 sm:gap-14 md:grid-cols-[minmax(0,1fr)_clamp(11rem,30%,16rem)]"
            : "max-w-2xl"
        }
      >
        <div className="min-w-0">
          <h1
            id="hero-heading"
            className="animate-rise font-serif text-[clamp(2.5rem,6.4vw,4.25rem)] font-bold lowercase leading-[1.02] tracking-[-0.03em] text-balance"
          >
            {greeting}{" "}
            <span aria-hidden="true" className="inline-block">
              👋
            </span>
          </h1>

          {roleLine !== "" && (
            <p className="mt-4 animate-rise text-[clamp(1rem,1.8vw,1.15rem)] leading-snug text-muted-foreground [animation-delay:60ms]">
              {roleLine}
            </p>
          )}

          {site.intro.trim() !== "" && (
            <p className="mt-6 max-w-lg animate-rise break-words text-[clamp(0.9375rem,1.4vw,1.0625rem)] leading-relaxed text-foreground/85 [animation-delay:120ms]">
              {site.intro}
            </p>
          )}

          {hasActions && (
            <div className="mt-8 flex animate-rise flex-wrap items-center gap-3 [animation-delay:180ms]">
              {email !== "" && (
                <a
                  href={`mailto:${email}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-all duration-200 hover:opacity-85 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Get in touch
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              )}
              {resumeUrl !== null && (
                <a
                  href={resumeUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Download CV
                  <Download aria-hidden="true" className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          )}

          {hasSocials && (
            <ul
              role="list"
              className="mt-6 flex animate-rise flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground [animation-delay:240ms]"
            >
              {site.socials.map((social, index) => (
                <li key={`${social.label}-${index}`}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 rounded-sm underline-offset-4 transition-colors duration-200 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {social.label}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-3.5"
                      strokeWidth={1.75}
                    />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {hasImages && <HeroImageStack images={portfolioImages} />}
      </div>
    </section>
  );
}
