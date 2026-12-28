import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";

import { getPublicImageBlob, isCacheablePublicImage } from "../utils/publicImageCache";
import { appLog } from "../utils/appLog";

type PublicImageProps = ComponentPropsWithoutRef<"img"> & { fallbackSrc?: string };

function responsiveSource(src: string, srcSet: string | undefined, width: number): string {
  if (!srcSet) return src;
  const candidates = srcSet.split(", ").flatMap(part => {
    const match = /^(\S+)\s+(\d+)w$/.exec(part.trim());
    return match ? [{ url: match[1], width: Number(match[2]) }] : [];
  }).sort((a, b) => a.width - b.width);
  const desired = width * Math.min(window.devicePixelRatio || 1, 3);
  return (candidates.find(candidate => candidate.width >= desired) ?? candidates.at(-1))?.url ?? src;
}

/** Cache the selected preview variant; use native responsive loading on fallback. */
export function PublicImage({ src, srcSet, sizes, loading, onError, fallbackSrc, ...props }: PublicImageProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const sourceKey = JSON.stringify([src, srcSet, fallbackSrc]);
  const [selection, setSelection] = useState<{ key: string; url: string } | null>(null);
  const selected = selection?.key === sourceKey ? selection.url : undefined;
  const [resolved, setResolved] = useState<{ key: string; source: string; url: string } | null>(null);
  const [retry, setRetry] = useState<{
    key: string;
    stage: "native" | "base" | "original";
  } | null>(null);
  const stage = retry?.key === sourceKey ? retry.stage : undefined;
  const cacheable = !!src && typeof window !== "undefined" && isCacheablePublicImage(src, window.location.origin);

  useEffect(() => {
    if (!src || !cacheable) return;
    const image = imageRef.current;
    const update = () => {
      const width = image?.getBoundingClientRect().width || window.innerWidth;
      setSelection({ key: sourceKey, url: responsiveSource(src, srcSet, width) });
    };
    update();
    const observer = image && typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (image) observer?.observe(image);
    return () => observer?.disconnect();
  }, [src, srcSet, cacheable, sourceKey]);

  useEffect(() => {
    if (!src || !cacheable || !selected) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    let observer: IntersectionObserver | undefined;
    const load = () => {
      void getPublicImageBlob(selected).then((blob) => {
        if (cancelled) return;
        if (blob) objectUrl = URL.createObjectURL(blob);
        setResolved({ key: sourceKey, source: selected, url: objectUrl ?? selected });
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
  }, [src, selected, cacheable, loading, sourceKey]);

  const active = resolved?.key === sourceKey && resolved.source === selected ? resolved : null;
  const imageSrc = stage === "original" ? fallbackSrc
    : stage === "base" ? src
    : stage === "native" ? selected
    : cacheable ? active?.url : src;
  const nativeResponsive = !stage && !cacheable;
  return (
    <img
      {...props}
      ref={imageRef}
      src={imageSrc}
      srcSet={nativeResponsive ? srcSet : undefined}
      sizes={nativeResponsive ? sizes : undefined}
      loading={loading}
      onError={(event) => {
        appLog("warn", "image", "preview-load-failed");
        // Retry a failed cached blob through the browser before discarding a
        // potentially valid derivative. Then try the smaller preview and original.
        if (!stage && selected && imageSrc?.startsWith("blob:")) {
          setRetry({ key: sourceKey, stage: "native" });
        } else if (src && !stage && (srcSet || (selected && selected !== src))) {
          setRetry({ key: sourceKey, stage: "base" });
        } else if (src && stage === "native" && selected !== src) {
          setRetry({ key: sourceKey, stage: "base" });
        } else if (fallbackSrc && fallbackSrc !== src && stage !== "original") {
          setRetry({ key: sourceKey, stage: "original" });
        } else {
          onError?.(event);
        }
      }}
    />
  );
}
