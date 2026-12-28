"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";

type WorkThumbnailProps = {
  src: string | null;
  sizes: string;
  compact?: boolean;
};

// 外层卡片始终保留 16:9 的转场位置和可点击区域。更换封面后重新加载。
export function WorkThumbnail({ src, sizes, compact = false }: WorkThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || src === failedSrc) {
    return (
      <span
        aria-hidden="true"
        data-thumbnail-failed={src ? "" : undefined}
        className="absolute inset-0 grid place-items-center text-portfolio-muted"
      >
        <Play className={compact ? "size-6" : "size-10"} />
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt=""
      fill
      unoptimized={src.startsWith("/media/thumbnail")}
      sizes={sizes}
      onError={() => setFailedSrc(src)}
      className={`object-cover transition-transform motion-reduce:transition-none md:group-hover:scale-105 ${
        compact ? "duration-500" : "duration-700 ease-(--ease-menu) md:group-focus-visible:scale-105"
      }`}
    />
  );
}
