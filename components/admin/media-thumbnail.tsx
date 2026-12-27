"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, ImageOff, Video } from "lucide-react";
import type { MediaFile } from "@/lib/admin-media";

// Browsers eagerly request metadata for every <video>. Mount the video only when
// its tile approaches the visible part of the library or picker.
type ThumbnailFile = Pick<MediaFile, "url">;

export function MediaThumbnail({ file, image, previewLoads = 0 }: {
  file: ThumbnailFile;
  image: boolean;
  previewLoads?: number;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(false);
  // A refreshed inventory or a successful full-size preview retries only the
  // broken tile. Healthy video elements keep their existing buffered frames.
  const [failure, setFailure] = useState<{ file: ThumbnailFile; previewLoads: number } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const failed = failure?.file === file && failure.previewLoads === previewLoads;
  function onError() {
    setLoaded(false);
    setFailure({ file, previewLoads });
  }
  const Placeholder = image ? ImageIcon : Video;
  useEffect(() => {
    if (image || nearby || !frame.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [image, nearby]);

  const style = "absolute inset-0 size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]";
  return (
    <span ref={frame} className="relative grid size-full place-items-center text-admin-fg-3">
      {!loaded && !failed && <Placeholder aria-hidden="true" className="size-6" />}
      {failed ? (
        <span className="flex items-center gap-1.5 text-xs"><ImageOff className="size-4" />暂无预览</span>
      ) : image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Admin-managed remote assets.
        <img loading="lazy" decoding="async" src={file.url} alt="" className={style}
          onLoad={() => setLoaded(true)} onError={onError} />
      ) : nearby ? (
        <video src={file.url} className={style} muted playsInline preload="metadata"
          onLoadedData={() => setLoaded(true)} onError={onError} />
      ) : null}
    </span>
  );
}
