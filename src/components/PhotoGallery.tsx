import { Download, ExternalLink } from "lucide-react";

import type { HeroImage } from "../types/site";
import { mediaUrl } from "../utils/media";

interface PhotoGalleryProps {
  images: HeroImage[];
}

export function PhotoGallery({ images }: PhotoGalleryProps) {
  const photos = images.flatMap((image, index) => {
    const url = mediaUrl(image.key);
    return url === null ? [] : [{ ...image, url, index }];
  });

  if (photos.length === 0) return null;

  return (
    <section
      id="photos"
      aria-labelledby="photos-heading"
      className="container-page pb-20 sm:pb-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Gallery
          </p>
          <h2
            id="photos-heading"
            className="mt-2 font-serif text-[clamp(2rem,4.8vw,3rem)] font-bold leading-tight tracking-[-0.02em]"
          >
            Work photos
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {photos.length} {photos.length === 1 ? "photo" : "photos"}
        </p>
      </div>

      <ul role="list" className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo) => (
          <li key={`${photo.url}-${photo.index}`}>
            <figure className="panel overflow-hidden">
              <a
                href={photo.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open full-size image: ${photo.alt}`}
                className="group block overflow-hidden bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <img
                  src={photo.url}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                />
              </a>
              <figcaption className="flex items-center justify-between gap-3 p-4">
                <span className="min-w-0 break-words text-sm font-medium">
                  {photo.alt}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <a
                    href={photo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${photo.alt} in a new tab`}
                    className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ExternalLink aria-hidden="true" className="size-4" />
                  </a>
                  <a
                    href={photo.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Download ${photo.alt}`}
                    className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Download aria-hidden="true" className="size-4" />
                  </a>
                </div>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
