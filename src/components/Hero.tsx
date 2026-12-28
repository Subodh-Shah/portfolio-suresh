import type { SiteContent } from "../types/site";
import { mediaUrl } from "../utils/media";
import { HeroImageStack } from "./HeroImageStack";
import { SocialIcon } from "./SocialIcon";

interface HeroProps {
  site: SiteContent;
}

export function Hero({ site }: HeroProps) {
  const displayName = site.name.trim() || "Portfolio";
  const roleLine = [site.role.trim(), site.location.trim()]
    .filter(Boolean)
    .join(" · ");
  const email = site.email?.trim() ?? "";
  const profilePhoto = site.profilePhotoKey
    ? { key: site.profilePhotoKey, alt: `Portrait of ${displayName}` }
    : undefined;
  const portfolioImages = profilePhoto === undefined ? [] : [profilePhoto];
  const hasImages = portfolioImages.some((image) => mediaUrl(image.key) !== null);

  return (
    <section
      id="bio"
      aria-labelledby="hero-heading"
      className="book-opening relative mx-auto max-w-6xl px-6 pt-5 pb-16 sm:px-10 sm:pt-8 sm:pb-24 lg:px-14"
    >
      <div
        className={
          hasImages
            ? "grid items-center gap-12 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.72fr)] md:gap-16"
            : "max-w-3xl"
        }
      >
        <div className="min-w-0">
          <h1
            id="hero-heading"
            className="font-serif text-[clamp(3.4rem,7.5vw,6rem)] font-semibold leading-[0.92] tracking-[-0.055em] text-balance"
          >
            {displayName}
          </h1>
          {roleLine !== "" && (
            <p className="mt-6 text-sm font-medium tracking-wide text-muted-foreground sm:text-base">
              {roleLine}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
            {email !== "" && (
              <a
                href={`mailto:${email}`}
                aria-label={`Email ${displayName}`}
                className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Send email
              </a>
            )}
            {site.socials.map((social, index) => (
              <a
                key={`${social.label}-${index}`}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${social.label} (opens in a new tab)`}
                title={social.label}
                className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SocialIcon label={social.label} href={social.href} className="size-4 text-accent" />
                {social.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
          <div className="mt-12 border-l-2 border-accent/60 pl-5 sm:mt-16 sm:pl-7">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              About
            </p>
            {site.intro.trim() !== "" && (
              <p className="mt-3 max-w-xl font-serif text-[clamp(1.2rem,2.3vw,1.65rem)] leading-[1.55] text-foreground/85">
                {site.intro}
              </p>
            )}
          </div>
        </div>
        {hasImages && (
          <div className="mx-auto w-full max-w-[22rem] md:mr-0">
            <HeroImageStack images={portfolioImages} thumbnailKey={site.profilePhotoThumbnailKey ?? site.profilePhotoDisplayKey} />
            <p className="mt-5 text-right font-serif text-sm italic text-muted-foreground">
              Portfolio portrait of {displayName}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
