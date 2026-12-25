import { ArrowUpRight } from "lucide-react";

import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";
import { HeroImageStack } from "./HeroImageStack";

interface HeroProps {
  site: SiteContent;
}

export function Hero({ site }: HeroProps) {
  const displayName = site.name.trim() || "A personal story";
  const roleLine = [site.role.trim(), site.location.trim()]
    .filter(Boolean)
    .join(" · ");
  const email = site.email?.trim() ?? "";
  const profilePhoto = site.profilePhotoKey
    ? { key: site.profilePhotoKey, alt: `Portrait of ${displayName}` }
    : site.images[0];
  const portfolioImages = profilePhoto === undefined ? [] : [profilePhoto];
  const hasImages = portfolioImages.some((image) => mediaUrl(image.key) !== null);

  return (
    <section
      id="bio"
      aria-labelledby="hero-heading"
      className="book-opening relative mx-auto max-w-6xl px-6 pt-10 pb-16 sm:px-10 sm:pt-16 sm:pb-24 lg:px-14"
    >
      <div className="mb-12 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:mb-16">
        <span className="h-px w-10 bg-border" aria-hidden="true" />
        A personal volume
      </div>
      <div
        className={
          hasImages
            ? "grid items-center gap-12 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.72fr)] md:gap-16"
            : "max-w-3xl"
        }
      >
        <div className="min-w-0">
          <p className="font-serif text-lg italic text-muted-foreground">The working life of</p>
          <h1
            id="hero-heading"
            className="mt-2 font-serif text-[clamp(3.4rem,9vw,7rem)] font-semibold leading-[0.88] tracking-[-0.055em] text-balance"
          >
            {displayName}
          </h1>
          {roleLine !== "" && (
            <p className="mt-6 text-sm font-medium tracking-wide text-muted-foreground sm:text-base">
              {roleLine}
            </p>
          )}
          <div className="mt-12 border-l border-border pl-5 sm:mt-16 sm:pl-7">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Foreword
            </p>
            {site.intro.trim() !== "" && (
              <p className="mt-3 max-w-xl font-serif text-[clamp(1.2rem,2.3vw,1.65rem)] leading-[1.55] text-foreground/85">
                {site.intro}
              </p>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {email !== "" && (
              <a
                href={`mailto:${email}`}
                className="rounded-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Correspond with Suresh
              </a>
            )}
            {site.socials.map((social, index) => (
              <a
                key={`${social.label}-${index}`}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1 rounded-sm text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {social.label}
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </div>
        {hasImages && (
          <div className="mx-auto w-full max-w-[22rem] md:mr-0">
            <HeroImageStack images={portfolioImages} />
            <p className="mt-5 text-right font-serif text-sm italic text-muted-foreground">
              {displayName}, in profile
            </p>
          </div>
        )}
      </div>
      <div className="mt-16 border-t border-border pt-4 text-xs uppercase tracking-[0.16em] text-muted-foreground sm:mt-24">
        Opening chapter
      </div>
    </section>
  );
}
