"use client";

import { ArrowRight, ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IntentPrefetchLink } from "@/components/intent-prefetch-link";
import { ServerNotice } from "@/components/server-notice";
import { ShowreelModal } from "@/components/showreel-modal";
import { siteConfig } from "@/lib/config";
import { DEFAULT_HERO_POSTER_URL } from "@/lib/hero";
import { formatWorksCount, HOME_HUD_NEWS_LIMIT, type HudNewsEntry } from "@/lib/home-hud";
import type { SiteNoticeValue } from "@/lib/site-notice";
import { HudInfoDrawer } from "./hud-info-drawer";

export interface HomeHudProps {
  heroVideoUrl: string | null;
  heroPosterUrl: string | null;
  worksCount: number;
  newsItems: HudNewsEntry[];
  showreel: { showreelUrl: string; videoType: "url" | "upload" };
  siteNotice: SiteNoticeValue | null;
  year?: number;
}

type NetworkConnection = EventTarget & { saveData?: boolean; effectiveType?: string };

const monoFont = { fontFamily: "var(--font-jetbrains-mono)" };
const pixelFont = { fontFamily: "var(--font-bitcount)" };
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function BackdropVideo({ src }: { src: string }) {
  const [shouldLoad, setShouldLoad] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: NetworkConnection }).connection;

    function updatePlayback() {
      const shouldSaveData = connection?.saveData || connection?.effectiveType === "2g" || connection?.effectiveType === "slow-2g";
      setShouldLoad(!shouldSaveData && !motion.matches);
      if (shouldSaveData || motion.matches) setReady(false);
    }

    const frame = requestAnimationFrame(updatePlayback);
    motion.addEventListener("change", updatePlayback);
    connection?.addEventListener("change", updatePlayback);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", updatePlayback);
      connection?.removeEventListener("change", updatePlayback);
    };
  }, []);

  if (!shouldLoad) return null;

  return (
    <video
      src={src}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      onCanPlay={() => setReady(true)}
      onError={() => setReady(false)}
      className={`absolute inset-0 size-full scale-105 object-cover transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
      style={{ filter: "blur(3px) brightness(0.45)" }}
    />
  );
}

function NewsFeed({ items }: { items: HudNewsEntry[] }) {
  return (
    <section aria-labelledby="hud-news-title" className="border border-white/15 bg-[#0a0a0d]/72 px-3.5 py-3 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3" style={monoFont}>
        <h2 id="hud-news-title" className="text-[10px] tracking-[0.22em] text-white/45">NEWS FEED</h2>
        <Link href="/news" className={`inline-flex min-h-11 min-w-11 items-center justify-end text-[11px] tracking-wider text-white/65 hover:text-white md:min-h-7 md:min-w-0 ${focusRing}`}>
          ALL <span className="ml-1" aria-hidden="true">↗</span>
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-xs text-neutral-500">暂无动态。</p>
      ) : (
        <ul>
          {items.slice(0, HOME_HUD_NEWS_LIMIT).map((item) => {
            const rowClass = "flex min-h-11 items-center gap-3 text-sm text-neutral-300 md:min-h-8";
            const content = (
              <>
                <span className="shrink-0 translate-y-[0.09em] text-xs text-neutral-400" style={pixelFont}>{item.date}</span>
                <span className="min-w-0 flex-1 truncate">{item.text}</span>
              </>
            );
            return (
              <li key={item.id} className="border-t border-white/8">
                {item.href ? (
                  <IntentPrefetchLink href={item.href} className={`group ${rowClass} hover:text-white ${focusRing}`}>
                    {content}
                    <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-neutral-400 transition-transform motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </IntentPrefetchLink>
                ) : (
                  <div className={rowClass}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function HomeHud({ heroVideoUrl, heroPosterUrl, worksCount, newsItems, showreel, siteNotice, year = 2026 }: HomeHudProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [showShowreel, setShowShowreel] = useState(false);
  const videoUrl = heroVideoUrl?.trim();
  const posterUrl = heroPosterUrl?.trim() || DEFAULT_HERO_POSTER_URL;
  const showreelUrl = showreel.showreelUrl.trim();
  const hasShowreel = showreelUrl.length > 0;

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
  }, []);

  return (
    <main className="relative min-h-[100dvh] w-full bg-[#080809] text-white md:h-screen md:overflow-hidden">
      <div className="relative min-h-[100dvh] w-full md:h-full md:min-h-0" inert={showShowreel} aria-hidden={showShowreel || undefined}>
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080809] md:absolute">
          <div
            className="absolute inset-0 scale-105 bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(posterUrl)})`, filter: "blur(3px) brightness(0.45)" }}
          />
          {videoUrl && <BackdropVideo key={videoUrl} src={videoUrl} />}
          <div
            className="absolute inset-0 opacity-30"
            style={{ backgroundImage: "radial-gradient(circle, black 0.5px, transparent 0.5px)", backgroundSize: "3px 3px" }}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-black/35 md:bg-linear-to-tr" />
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 hidden border-white/30 md:block">
          <span className="absolute top-4 left-4 size-4 border-t border-l border-inherit" />
          <span className="absolute top-4 right-4 size-4 border-t border-r border-inherit" />
          <span className="absolute bottom-4 left-4 size-4 border-b border-l border-inherit" />
          <span className="absolute right-4 bottom-4 size-4 border-r border-b border-inherit" />
        </div>

        <div className="pointer-events-none absolute inset-x-5 top-6 z-10 flex items-center justify-between gap-4 text-[10px] tracking-[0.18em] text-white/45 md:inset-x-12 md:text-[11px]" style={monoFont}>
          <span className="inline-flex items-center gap-2.5"><span aria-hidden="true" className="size-1.5 bg-white" />{videoUrl ? "LIVE REEL" : "PORTFOLIO"}</span>
          <span>NONACOLA3.COM · {year}</span>
        </div>

        <ServerNotice notice={siteNotice} />

        <div className="relative z-10 flex min-h-[100dvh] flex-col justify-end gap-8 px-5 pt-16 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:h-full md:min-h-0 md:flex-row md:items-end md:justify-between md:gap-4 md:px-12 md:pb-12">
          <h1 className="text-5xl leading-[0.98] font-normal tracking-[-0.03em] sm:text-6xl md:text-7xl md:max-lg:text-[clamp(3rem,7vw,4.5rem)] xl:text-8xl" style={{ fontFamily: "var(--font-montserrat)" }}>
            {siteConfig.name}
          </h1>

          <div className="flex w-full min-w-0 flex-col gap-2.5 md:w-[360px] lg:w-[380px]">
            <div className="grid grid-cols-[1.35fr_1fr] gap-2" style={pixelFont}>
              <Link href="/works" className={`group flex min-h-12 items-center justify-between gap-2 border border-white bg-white/95 px-3.5 text-lg text-[#0a0a0a] transition-colors hover:bg-white motion-reduce:transition-none ${focusRing} ${hasShowreel ? "" : "col-span-2"}`}>
                <span className="leading-none translate-y-[0.09em]">WORKS</span>
                <span className="flex items-center gap-2 text-xs" style={monoFont}>
                  <span>{formatWorksCount(worksCount)}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none" />
                </span>
              </Link>
              {hasShowreel && (
                <button
                  type="button"
                  onClick={() => {
                    setInfoOpen(false);
                    setShowShowreel(true);
                  }}
                  className={`flex min-h-12 items-center justify-between gap-2 border border-white/20 bg-[#0a0a0d]/72 px-3.5 text-lg text-neutral-100 backdrop-blur-md transition-colors hover:border-white/75 motion-reduce:transition-none ${focusRing}`}
                >
                  <span className="leading-none translate-y-[0.09em]">REEL</span>
                  <Play aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </div>

            <NewsFeed items={newsItems} />
            <HudInfoDrawer open={infoOpen} onOpenChange={setInfoOpen} />
          </div>
        </div>
      </div>

      {showShowreel && (
        <ShowreelModal initialShowreel={{ showreelUrl, videoType: showreel.videoType }} onClose={() => setShowShowreel(false)} />
      )}
    </main>
  );
}
