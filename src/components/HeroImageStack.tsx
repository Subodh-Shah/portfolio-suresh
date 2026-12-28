import { clsx } from "clsx";

import type { HeroImage } from "../types/site";
import { mediaUrl } from "../utils/media";
import { PublicImage } from "./PublicImage";

interface HeroImageStackProps {
  images: HeroImage[];
  thumbnailKey?: string;
}

const CARD_POSITIONS = [
  // Front card.
  "z-30 group-hover:scale-[1.02]",
  // Second card fans left behind the front.
  "z-20 -translate-x-3 translate-y-1 -rotate-[6deg] group-hover:-translate-x-5 group-hover:-rotate-[9deg] md:-translate-x-4",
  // Third card fans right behind both.
  "z-10 translate-x-3 translate-y-2 rotate-[6deg] group-hover:translate-x-5 group-hover:rotate-[9deg] md:translate-x-4",
];

export function HeroImageStack({ images, thumbnailKey }: HeroImageStackProps) {
  const resolved = images
    .flatMap((image) => {
      const src = mediaUrl(image.key);
      return src === null ? [] : [{ src, alt: image.alt }];
    })
    .slice(0, 3);

  if (resolved.length === 0) return null;

  return (
    <div className="group relative mx-auto aspect-[3/4] w-[clamp(11rem,52vw,14rem)] animate-rise [animation-delay:140ms] md:mr-0 md:ml-auto md:w-[92%]">
      {resolved.map((image, index) => (
        <a
          key={`${image.src}-${index}`}
          href={image.src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open image: ${image.alt}`}
          className={clsx(
            "absolute inset-0 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_22px_48px_-22px_rgb(0_0_0/0.45)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:shadow-[0_22px_48px_-18px_rgb(0_0_0/0.85)]",
            CARD_POSITIONS[index],
          )}
        >
          <PublicImage
            src={mediaUrl(thumbnailKey) ?? image.src}
            fallbackSrc={image.src}
            alt={image.alt}
            width={600}
            height={800}
            draggable={false}
            decoding="async"
            fetchPriority={index === 0 ? "high" : "low"}
            loading={index === 0 ? "eager" : "lazy"}
            className="pointer-events-none h-full w-full select-none object-cover"
          />
        </a>
      ))}
    </div>
  );
}
