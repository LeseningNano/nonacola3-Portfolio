"use client";

import { ArrowRight, ArrowUpRight, ChevronDown, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
} from "react";
import { IntentPrefetchLink } from "@/components/intent-prefetch-link";
import { ServerNotice } from "@/components/server-notice";
import { ShowreelModal } from "@/components/showreel-modal";
import { siteConfig } from "@/lib/config";
import { DEFAULT_HERO_POSTER_URL } from "@/lib/hero";
import { resolveActiveHomeEvent, type HomeEventConfig } from "@/lib/home-event";
import {
  formatWorksCount,
  HOME_HUD_NEWS_LIMIT,
  HOME_HUD_WORKS_LIMIT,
  type HudNewsEntry,
  type HudWorkEntry,
} from "@/lib/home-hud";
import type { SiteNoticeValue } from "@/lib/site-notice";
import { HudInfoDrawer } from "./hud-info-drawer";

export interface HomeHudProps {
  heroVideoUrl: string | null;
  heroPosterUrl: string | null;
  worksCount: number;
  latestWorks?: HudWorkEntry[];
  newsItems: HudNewsEntry[];
  showreel: { showreelUrl: string; videoType: "url" | "upload" };
  siteNotice: SiteNoticeValue | null;
  event?: HomeEventConfig | null;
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
      className={`absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
    />
  );
}

function LatestWorks({
  items,
  featuredWorkId = null,
}: {
  items: HudWorkEntry[];
  featuredWorkId?: string | null;
}) {
  return (
    <section
      aria-labelledby="hud-latest-works-title"
      className="border border-white/15 bg-[#0a0a0d]/72 px-3 py-2.5 backdrop-blur-md md:px-3.5 md:py-3 2xl:px-4 2xl:py-3.5 min-[2000px]:px-5 min-[2000px]:py-4"
    >
      <div className="flex items-center justify-between gap-3" style={monoFont}>
        <h2
          id="hud-latest-works-title"
          className="text-[10px] tracking-[0.22em] text-white/45 2xl:text-[11px] min-[2000px]:text-xs"
        >
          LATEST WORKS
        </h2>
        <Link
          href="/works"
          className={`-my-2.5 inline-flex min-h-11 min-w-11 items-center justify-end text-[11px] tracking-wider text-white/65 hover:text-white active:text-white md:my-0 md:min-h-7 md:min-w-0 2xl:text-xs ${focusRing}`}
        >
          ALL <span className="ml-1" aria-hidden="true">↗</span>
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-xs text-neutral-500 2xl:text-sm">暂无作品。</p>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-2.5 md:mt-1.5 2xl:mt-2 2xl:gap-3 min-[2000px]:gap-4">
          {items.slice(0, HOME_HUD_WORKS_LIMIT).map((work) => (
            <IntentPrefetchLink
              key={work.id}
              href={work.href}
              className={`group block min-w-0 active:opacity-80 ${focusRing}`}
            >
              <div
                data-vt-id={work.id}
                className="relative aspect-video overflow-hidden border border-white/12 bg-neutral-900"
              >
                {work.thumbnail ? (
                  <Image
                    src={work.thumbnail}
                    alt=""
                    fill
                    unoptimized={work.thumbnail.startsWith("/media/thumbnail")}
                    sizes="(min-width: 2000px) 295px, (min-width: 1536px) 250px, (min-width: 1024px) 210px, 45vw"
                    className="object-cover transition-transform duration-500 motion-reduce:transition-none md:group-hover:scale-105"
                  />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <Play aria-hidden="true" className="size-6 text-neutral-600" />
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-black/20 transition-opacity duration-300 motion-reduce:transition-none md:group-hover:opacity-0"
                />
                {featuredWorkId === work.id && (
                  <span
                    className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.16em]"
                    style={{
                      ...monoFont,
                      backgroundColor: "var(--hud-accent)",
                      color: "var(--hud-accent-fg)",
                    }}
                  >
                    NEW
                  </span>
                )}
              </div>
              <p className="mt-1.5 truncate text-xs text-neutral-200 transition-colors group-hover:text-white 2xl:mt-2 2xl:text-sm min-[2000px]:text-[15px]">
                {work.title}
              </p>
              {work.meta && (
                <p
                  className="mt-0.5 truncate text-[10px] tracking-wider text-neutral-400 2xl:text-[11px] min-[2000px]:text-xs"
                  style={monoFont}
                >
                  {work.meta}
                </p>
              )}
            </IntentPrefetchLink>
          ))}
        </div>
      )}
    </section>
  );
}

function NewsFeed({ items }: { items: HudNewsEntry[] }) {
  return (
    <section
      aria-labelledby="hud-news-title"
      className="border border-white/15 bg-[#0a0a0d]/72 px-3 py-2.5 backdrop-blur-md md:px-3.5 md:py-3 2xl:px-4 2xl:py-3.5 min-[2000px]:px-5 min-[2000px]:py-4"
    >
      <div className="flex items-center justify-between gap-3" style={monoFont}>
        <h2
          id="hud-news-title"
          className="text-[10px] tracking-[0.22em] text-white/45 2xl:text-[11px] min-[2000px]:text-xs"
        >
          NEWS FEED
        </h2>
        <Link
          href="/news"
          className={`-my-2.5 inline-flex min-h-11 min-w-11 items-center justify-end text-[11px] tracking-wider text-white/65 hover:text-white active:text-white md:my-0 md:min-h-7 md:min-w-0 2xl:text-xs ${focusRing}`}
        >
          ALL <span className="ml-1" aria-hidden="true">↗</span>
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-xs text-neutral-500 2xl:text-sm">暂无动态。</p>
      ) : (
        <ul className="mt-1.5 md:mt-0">
          {items.slice(0, HOME_HUD_NEWS_LIMIT).map((item) => {
            const linkRowClass = "flex min-h-11 items-center gap-2.5 text-[13px] text-neutral-300 md:min-h-8 md:gap-3 md:text-sm 2xl:min-h-9 2xl:text-[15px] min-[2000px]:min-h-10 min-[2000px]:text-base";
            const staticRowClass = "flex min-h-9 items-center gap-2.5 text-[13px] text-neutral-300 md:min-h-8 md:gap-3 md:text-sm 2xl:min-h-9 2xl:text-[15px] min-[2000px]:min-h-10 min-[2000px]:text-base";
            const content = (
              <>
                <span className="shrink-0 translate-y-[0.09em] text-xs text-neutral-400 2xl:text-[13px] min-[2000px]:text-sm" style={pixelFont}>{item.date}</span>
                <span className="min-w-0 flex-1 truncate">{item.text}</span>
              </>
            );
            return (
              <li key={item.id} className="border-t border-white/8">
                {item.href ? (
                  <IntentPrefetchLink href={item.href} className={`group ${linkRowClass} hover:text-white active:text-white ${focusRing}`}>
                    {content}
                    <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-neutral-400 transition-transform motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none 2xl:size-4" />
                  </IntentPrefetchLink>
                ) : (
                  <div className={staticRowClass}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function HomeHud({
  heroVideoUrl,
  heroPosterUrl,
  worksCount,
  latestWorks = [],
  newsItems,
  showreel,
  siteNotice,
  event = null,
  year = 2026,
}: HomeHudProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [showShowreel, setShowShowreel] = useState(false);
  const [hoveredZone, setHoveredZone] = useState<"left" | "right" | null>(null);
  const [focusedZone, setFocusedZone] = useState<"left" | "right" | null>(null);
  const [mobilePanelRevealed, setMobilePanelRevealed] = useState(false);
  const rightZoneRef = useRef<HTMLDivElement>(null);
  const activeEvent = resolveActiveHomeEvent(event);
  const videoUrl = activeEvent?.heroVideoUrl ?? (heroVideoUrl?.trim() || null);
  const posterUrl = activeEvent?.heroPosterUrl ?? (heroPosterUrl?.trim() || DEFAULT_HERO_POSTER_URL);
  const showreelUrl = showreel.showreelUrl.trim();
  const hasShowreel = showreelUrl.length > 0;
  const hasEventCta = Boolean(activeEvent?.cta);
  const eventThemeStyle = activeEvent
    ? ({
        "--hud-accent": activeEvent.accent,
        "--hud-accent-fg": activeEvent.accentForeground,
      } as CSSProperties)
    : undefined;
  const isMobilePanelVisible = mobilePanelRevealed || focusedZone === "right" || infoOpen;
  const isBackgroundDimmed = infoOpen || hoveredZone !== null || focusedZone !== null || mobilePanelRevealed;

  function createZoneHandlers(zone: "left" | "right") {
    return {
      onPointerEnter: (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== "touch") setHoveredZone(zone);
      },
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== "touch") {
          setHoveredZone((current) => (current === zone ? null : current));
        }
      },
      onFocus: () => setFocusedZone(zone),
      onBlur: (event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocusedZone((current) => (current === zone ? null : current));
        }
      },
    };
  }

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
  }, []);

  useEffect(() => {
    const target = rightZoneRef.current;
    if (!target) return;

    const desktopQuery = window.matchMedia("(min-width: 768px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => {
        setMobilePanelRevealed(!desktopQuery.matches);
      });
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (desktopQuery.matches) {
          setMobilePanelRevealed(false);
          return;
        }
        const entry = entries[0];
        if (!entry) return;
        setMobilePanelRevealed(entry.isIntersecting);
      },
      { threshold: motionQuery.matches ? 0.01 : 0.08 },
    );

    observer.observe(target);

    function handleViewportChange() {
      if (desktopQuery.matches) {
        setMobilePanelRevealed(false);
      }
    }

    desktopQuery.addEventListener("change", handleViewportChange);
    return () => {
      observer.disconnect();
      desktopQuery.removeEventListener("change", handleViewportChange);
    };
  }, []);

  const headingNode = (
    <h1
      className="whitespace-nowrap text-[clamp(2.4rem,11vw,3.5rem)] leading-[0.95] font-normal tracking-[-0.03em] drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)] sm:text-6xl md:text-6xl lg:text-7xl xl:text-8xl 2xl:text-[6.5rem] min-[2000px]:text-[7.5rem]"
      style={{ fontFamily: "var(--font-montserrat)" }}
    >
      {siteConfig.name}
    </h1>
  );

  const ctaClassName = `group flex min-h-12 w-full items-center gap-2.5 border px-3.5 text-xs font-semibold tracking-[0.12em] transition-opacity hover:opacity-95 active:opacity-85 motion-reduce:transition-none xl:min-h-[52px] xl:text-[13px] 2xl:min-h-14 2xl:px-4 2xl:text-sm min-[2000px]:min-h-16 min-[2000px]:px-5 min-[2000px]:text-[15px] ${focusRing}`;
  const ctaStyle: CSSProperties | undefined = activeEvent?.cta
    ? {
        ...monoFont,
        backgroundColor: "var(--hud-accent)",
        borderColor: "var(--hud-accent)",
        color: "var(--hud-accent-fg)",
        boxShadow: "0 8px 28px color-mix(in srgb, var(--hud-accent) 26%, transparent)",
      }
    : undefined;

  return (
    <main
      className="relative min-h-[100dvh] w-full bg-[#080809] text-white md:h-screen md:overflow-hidden"
      style={eventThemeStyle}
    >
      <div className="relative min-h-[100dvh] w-full md:h-full md:min-h-0" inert={showShowreel} aria-hidden={showShowreel || undefined}>
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080809] md:absolute">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${JSON.stringify(posterUrl)})` }}
          />
          {videoUrl && <BackdropVideo key={videoUrl} src={videoUrl} />}
          <div className="absolute inset-0 bg-black/45 md:bg-black/42 md:backdrop-blur-[2px]" />
          <div
            className="absolute inset-0 opacity-25"
            style={{ backgroundImage: "radial-gradient(circle, black 0.5px, transparent 0.5px)", backgroundSize: "3px 3px" }}
          />
          {activeEvent && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(circle at 22% 78%, color-mix(in srgb, var(--hud-accent) 18%, transparent), transparent 52%)",
              }}
            />
          )}
          <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/15 to-black/35 md:bg-linear-to-tr md:from-black/65 md:via-black/5 md:to-black/30" />
          <div
            data-hud-dim-scrim
            className={`absolute inset-0 bg-black/35 transition-opacity duration-500 ease-out motion-reduce:transition-none md:bg-black/32 md:backdrop-blur-[2px] ${
              isBackgroundDimmed ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 hidden border-white/30 md:block"
          style={
            activeEvent
              ? { borderColor: "color-mix(in srgb, var(--hud-accent) 55%, transparent)" }
              : undefined
          }
        >
          <span className="absolute top-4 left-4 size-4 border-t border-l border-inherit 2xl:top-6 2xl:left-6 2xl:size-5 min-[2000px]:size-6" />
          <span className="absolute top-4 right-4 size-4 border-t border-r border-inherit 2xl:top-6 2xl:right-6 2xl:size-5 min-[2000px]:size-6" />
          <span className="absolute bottom-4 left-4 size-4 border-b border-l border-inherit 2xl:bottom-6 2xl:left-6 2xl:size-5 min-[2000px]:size-6" />
          <span className="absolute right-4 bottom-4 size-4 border-r border-b border-inherit 2xl:right-6 2xl:bottom-6 2xl:size-5 min-[2000px]:size-6" />
        </div>

        <div className="pointer-events-none absolute inset-x-4 top-[calc(env(safe-area-inset-top)+1rem)] z-10 flex items-center justify-between gap-3 text-[10px] leading-none tracking-[0.16em] text-white/75 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] md:inset-x-11 md:top-[16.5px] md:-translate-y-1/2 md:gap-4 md:text-[11px] md:tracking-[0.18em] 2xl:inset-x-14 2xl:top-[24.5px] 2xl:text-xs min-[2000px]:inset-x-16 min-[2000px]:text-[13px]" style={monoFont}>
          <span className="inline-flex items-center gap-2 md:gap-2.5">
            <span
              aria-hidden="true"
              className="size-1.5 bg-white 2xl:size-2"
              style={
                activeEvent
                  ? { backgroundColor: "var(--hud-accent)", boxShadow: "0 0 10px var(--hud-accent)" }
                  : undefined
              }
            />
            {activeEvent ? activeEvent.railLabel : videoUrl ? "LIVE REEL" : "PORTFOLIO"}
          </span>
          <span>NONACOLA3.COM · {year}</span>
        </div>

        <ServerNotice notice={siteNotice} />

        <div className="relative z-10 flex flex-col px-4 md:h-full md:min-h-0 md:flex-row md:items-end md:justify-between md:gap-8 md:px-12 md:pt-16 md:pb-12 2xl:px-16 2xl:pb-14 min-[2000px]:px-20 min-[2000px]:pb-16">
          <div
            data-hud-zone="left"
            {...createZoneHandlers("left")}
            className="flex min-h-[100dvh] w-full min-w-0 flex-col justify-end gap-3 pt-[calc(env(safe-area-inset-top)+3.75rem)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:min-h-0 md:w-fit md:justify-start md:gap-4 md:pt-0 md:pb-0 2xl:gap-5 min-[2000px]:gap-6"
          >
            {activeEvent?.coBrand ? (
              <div className="flex items-center gap-3 md:gap-4 2xl:gap-5">
                {headingNode}
                <div
                  data-hud-event-cobrand={activeEvent.coBrand.type}
                  className="flex min-w-0 items-center gap-3 md:gap-4 2xl:gap-5"
                >
                  <span
                    aria-hidden="true"
                    className="h-8 w-px shrink-0 sm:h-10 lg:h-12 xl:h-16 2xl:h-[4.5rem] min-[2000px]:h-20"
                    style={{
                      background:
                        "linear-gradient(to bottom, transparent, var(--hud-accent), transparent)",
                    }}
                  />
                  {activeEvent.coBrand.type === "image" ? (
                    <Image
                      src={activeEvent.coBrand.src}
                      alt={activeEvent.coBrand.alt}
                      width={activeEvent.coBrand.width}
                      height={activeEvent.coBrand.height}
                      unoptimized={
                        activeEvent.coBrand.src.startsWith("https://") ||
                        /\.svg(?:[?#]|$)/i.test(activeEvent.coBrand.src)
                      }
                      className="h-7 w-auto max-w-[38vw] object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] sm:h-9 lg:h-11 xl:h-14 2xl:h-16 md:max-w-[240px] min-[2000px]:h-[4.5rem] min-[2000px]:max-w-[300px]"
                    />
                  ) : (
                    <div className="flex min-w-0 flex-col gap-0.5 2xl:gap-1" style={monoFont}>
                      {activeEvent.coBrand.kicker && (
                        <span
                          className="truncate text-[9px] tracking-[0.22em] md:text-[10px] 2xl:text-xs"
                          style={{ color: "var(--hud-accent)" }}
                        >
                          {activeEvent.coBrand.kicker}
                        </span>
                      )}
                      <span className="truncate text-base font-semibold tracking-[0.14em] text-white sm:text-lg lg:text-xl xl:text-2xl 2xl:text-[26px] min-[2000px]:text-3xl">
                        {activeEvent.coBrand.title}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              headingNode
            )}

            {activeEvent?.cta &&
              (activeEvent.cta.external ? (
                <a
                  data-hud-event-cta="external"
                  href={activeEvent.cta.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={ctaClassName}
                  style={ctaStyle}
                >
                  <Play aria-hidden="true" className="size-3.5 shrink-0 fill-current 2xl:size-4" />
                  <span className="min-w-0 flex-1 truncate">{activeEvent.cta.label}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none 2xl:size-5" />
                </a>
              ) : (
                <IntentPrefetchLink
                  data-hud-event-cta="internal"
                  href={activeEvent.cta.href}
                  className={ctaClassName}
                  style={ctaStyle}
                >
                  <Play aria-hidden="true" className="size-3.5 shrink-0 fill-current 2xl:size-4" />
                  <span className="min-w-0 flex-1 truncate">{activeEvent.cta.label}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none 2xl:size-5" />
                </IntentPrefetchLink>
              ))}

            <div className="grid w-full grid-cols-[1.35fr_1fr] gap-2 2xl:gap-2.5 min-[2000px]:gap-3" style={pixelFont}>
              <Link
                href="/works"
                className={`group flex min-h-12 min-w-0 items-center justify-between gap-2 border px-3.5 text-lg transition-colors motion-reduce:transition-none xl:min-h-[52px] xl:text-xl 2xl:min-h-14 2xl:px-4 2xl:text-[22px] min-[2000px]:min-h-16 min-[2000px]:px-5 min-[2000px]:text-2xl ${
                  hasEventCta
                    ? "border-white/24 bg-[#0a0a0d]/72 text-neutral-100 backdrop-blur-md hover:border-white/75 active:border-white/75 active:bg-white/10"
                    : "border-white bg-white/95 text-[#0a0a0a] hover:bg-white active:bg-white/85"
                } ${focusRing} ${hasShowreel ? "" : "col-span-2"}`}
              >
                <span className="leading-none translate-y-[0.09em]">WORKS</span>
                <span className="flex items-center gap-2 text-xs 2xl:text-[13px] min-[2000px]:text-sm" style={monoFont}>
                  <span>{formatWorksCount(worksCount)}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none 2xl:size-5" />
                </span>
              </Link>
              {hasShowreel && (
                <button
                  type="button"
                  onClick={() => {
                    setInfoOpen(false);
                    setShowShowreel(true);
                  }}
                  className={`flex min-h-12 min-w-0 items-center justify-between gap-2 border border-white/20 bg-[#0a0a0d]/72 px-3.5 text-lg text-neutral-100 backdrop-blur-md transition-colors hover:border-white/75 active:border-white/75 active:bg-white/10 motion-reduce:transition-none xl:min-h-[52px] xl:text-xl 2xl:min-h-14 2xl:px-4 2xl:text-[22px] min-[2000px]:min-h-16 min-[2000px]:px-5 min-[2000px]:text-2xl ${focusRing}`}
                >
                  <span className="leading-none translate-y-[0.09em]">REEL</span>
                  <Play aria-hidden="true" className="size-3.5 2xl:size-4 min-[2000px]:size-4.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => rightZoneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className={`mt-1 flex min-h-11 w-full items-center justify-center gap-2 text-[10px] tracking-[0.22em] text-white/60 transition-colors active:text-white md:hidden ${focusRing}`}
              style={monoFont}
            >
              <span>LATEST · NEWS · INFO</span>
              <ChevronDown aria-hidden="true" className="size-3.5 animate-bounce motion-reduce:animate-none" />
            </button>
          </div>

          <div
            ref={rightZoneRef}
            data-hud-zone="right"
            data-mobile-revealed={isMobilePanelVisible ? "true" : "false"}
            {...createZoneHandlers("right")}
            className={`flex w-full min-w-0 scroll-mt-4 flex-col gap-2.5 pt-2 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] transition-[opacity,translate] duration-500 ease-(--ease-menu) motion-reduce:transition-none md:w-[330px] md:translate-y-0 md:pt-0 md:pb-0 md:opacity-100 lg:w-[410px] xl:w-[460px] 2xl:w-[540px] 2xl:gap-3 min-[2000px]:w-[640px] min-[2000px]:gap-3.5 ${
              isMobilePanelVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
          >
            <LatestWorks items={latestWorks} featuredWorkId={activeEvent?.featuredWorkId ?? null} />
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
