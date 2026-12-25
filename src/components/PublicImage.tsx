import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";

import { getPublicImageBlob, isCacheablePublicImage } from "../utils/publicImageCache";

type PublicImageProps = ComponentPropsWithoutRef<"img">;

/** Caches published preview images when possible, with a native image fallback. */
export function PublicImage({ src, loading, onError, ...props }: PublicImageProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [resolved, setResolved] = useState<{ source: string; url: string } | null>(null);
  const cacheable = !!src && typeof window !== "undefined" && isCacheablePublicImage(src, window.location.origin);

  useEffect(() => {
    if (!src || !cacheable) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    let observer: IntersectionObserver | undefined;
    const load = () => {
      void getPublicImageBlob(src).then((blob) => {
        if (cancelled) return;
        if (blob) objectUrl = URL.createObjectURL(blob);
        setResolved({ source: src, url: objectUrl ?? src });
      });
    };
    if (loading === "lazy" && imageRef.current && "IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        load();
      }, { rootMargin: "300px" });
      observer.observe(imageRef.current);
    } else {
      load();
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, cacheable, loading]);

  const imageSrc = cacheable ? (resolved?.source === src ? resolved.url : undefined) : src;
  return (
    <img
      {...props}
      ref={imageRef}
      src={imageSrc}
      loading={loading}
      onError={(event) => {
        if (src && imageSrc?.startsWith("blob:")) {
          setResolved({ source: src, url: src });
          return;
        }
        onError?.(event);
      }}
    />
  );
}
