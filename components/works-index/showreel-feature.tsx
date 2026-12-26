"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";
import { getEmbedUrl } from "@/lib/utils";
import { createThumbnailProxyPath } from "@/lib/works-index";
import { DEFAULT_SHOWREEL_POSTER_URL } from "@/lib/showreel";
import { useWorksLanguage } from "./works-language-provider";
import { useLocaleFade } from "./use-locale-fade";

interface ShowreelFeatureProps {
  showreelUrl: string;
  videoType: "url" | "upload";
  posterUrl?: string | null;
  duration?: string | null;
}

export function ShowreelFeature({ showreelUrl, videoType, posterUrl, duration }: ShowreelFeatureProps) {
  const [active, setActive] = useState(false);
  const { copy } = useWorksLanguage();
  const fade = useLocaleFade();
  const embedSrc = getEmbedUrl(showreelUrl);
  const separator = embedSrc.includes("?") ? "&" : "?";
  const poster = posterUrl?.trim() || DEFAULT_SHOWREEL_POSTER_URL;
  const proxiedPoster = createThumbnailProxyPath(poster);

  return (
    <section aria-labelledby="showreel-heading" className="border-t border-white/10 pt-5 md:pt-6">
      <div className="relative aspect-video overflow-hidden bg-black">
        {active ? (
          videoType === "upload" ? (
            <video src={showreelUrl} controls autoPlay playsInline className="h-full w-full object-contain" />
          ) : (
            <iframe
              src={`${embedSrc}${separator}autoplay=1&mute=1&muted=1`}
              title={copy.showreel.frameTitle}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          )
        ) : (
          <button
            type="button"
            aria-label={copy.showreel.playLabel}
            onClick={() => setActive(true)}
            className="group absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          >
            <Image
              src={proxiedPoster ?? poster}
              unoptimized={Boolean(proxiedPoster)}
              alt=""
              fill
              preload
              sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 767px) calc(100vw - 64px), (max-width: 1199px) calc(100vw - 96px), 1104px"
              className="object-cover transition-transform duration-500 motion-reduce:transition-none md:group-hover:scale-[1.015]"
            />
            <span className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/15" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="pulse-ring relative flex h-16 w-16 items-center justify-center rounded-full border border-white/60 bg-black/35 backdrop-blur-sm transition-transform duration-300 motion-reduce:transition-none md:group-hover:scale-[1.08]">
                <Play aria-hidden="true" className="ml-1 h-6 w-6 fill-white text-white" />
              </span>
            </span>
          </button>
        )}
        {/* 开场：与首页加载画面同款的中线 + 上下黑幕拉开，只在挂载时播放一次 */}
        <span aria-hidden="true" className="reel-curtain-top pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[#0a0a0a]" />
        <span aria-hidden="true" className="reel-curtain-bottom pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[#0a0a0a]" />
        <span aria-hidden="true" className="reel-seam pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white" />
      </div>

      <div ref={fade} className="mt-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs tracking-[0.28em] text-neutral-400">{copy.showreel.label}</p>
          <h2 id="showreel-heading" className="mt-2 text-xl text-balance text-white md:text-2xl">
            {copy.showreel.title}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-400">
            {copy.showreel.description}
          </p>
        </div>
        {duration?.trim() ? <p className="text-sm tabular-nums text-neutral-400">{duration.trim()}</p> : null}
      </div>
    </section>
  );
}
