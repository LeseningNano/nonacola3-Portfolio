"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { siteConfig } from "@/lib/config";
import { DEFAULT_HERO_POSTER_URL } from "@/lib/hero";
import {
  HERO_BUTTON_DELAY_MS,
  HERO_SUBTITLE_DELAY_MS,
  getHeroLetters,
  resolvePendingIntroPhase,
  type HeroIntroPhase,
} from "@/lib/hero-intro";
import { shouldSkipLoader } from "@/lib/loader-intro";
import { LoadingScreen } from "./loading-screen";
import { SCROLL_CONTAINER_ID } from "./smooth-scroll-container";

// 仅在浏览器 effect 中调用：刷新 / 回访，或开启减少动态效果时不播放加载画面
function readLoaderSkip() {
  return shouldSkipLoader(
    Boolean(sessionStorage.getItem("hero-loaded")),
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function HeroVideo({ videoUrl, posterUrl }: { videoUrl: string | null; posterUrl?: string | null }) {
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [loaderVisible, setLoaderVisible] = useState(false);
  // 名字逐字入场只在首访（有加载层遮住页面时）播放；刷新 / 回访保持静态，
  // 避免已经绘制出来的名字先消失再升起。
  const [introPhase, setIntroPhase] = useState<HeroIntroPhase>("static");
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const archiveLinksRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const loadTriggered = useRef(false);
  const rafId = useRef(0);
  const introDoneRef = useRef(false);
  const nudgeRaf = useRef(0);
  const effectivePosterUrl = posterUrl?.trim() || DEFAULT_HERO_POSTER_URL;

  // Parallax + scroll-driven styles: write to DOM directly, no React re-render
  useLayoutEffect(() => {
    function getScrollTop() {
      const container = document.getElementById(SCROLL_CONTAINER_ID);
      // 容器仅在 md+ 是滚动元素；移动端由 window 滚动
      if (container && container.clientHeight < container.scrollHeight) {
        return container.scrollTop;
      }
      return window.scrollY;
    }

    function apply() {
      rafId.current = 0;
      const scrollTop = getScrollTop();
      const heroHeight = window.innerHeight;
      if (scrollTop > heroHeight) return;

      const progress = scrollTop / heroHeight;

      if (videoWrapRef.current) {
        videoWrapRef.current.style.transform = `translateY(${scrollTop * 0.4}px)`;
      }
      if (videoRef.current) {
        videoRef.current.style.filter = `blur(4px) brightness(${0.5 - progress * 0.3})`;
      }
      if (posterRef.current) {
        posterRef.current.style.filter = `blur(4px) brightness(${0.5 - progress * 0.3})`;
      }
      const fade = Math.max(0, 1 - progress * 2.5);
      if (contentRef.current) {
        contentRef.current.style.opacity = String(fade);
      }
      if (archiveLinksRef.current) {
        archiveLinksRef.current.style.opacity = introDoneRef.current ? String(fade) : "0";
        archiveLinksRef.current.style.pointerEvents =
          introDoneRef.current && progress <= 0.45 ? "auto" : "none";
      }
      if (hintRef.current) {
        const baseFade = Math.max(0, 1 - progress * 2.5);
        hintRef.current.style.opacity = introDoneRef.current ? String(baseFade) : "0";
      }
    }

    function onScroll() {
      if (!rafId.current) rafId.current = requestAnimationFrame(apply);
    }

    const container = document.getElementById(SCROLL_CONTAINER_ID);
    // 移动端容器不滚动，监听 window；md+ 监听容器
    const isContainerScroll = container && container.clientHeight < container.scrollHeight;
    const target: HTMLElement | Window = isContainerScroll ? container! : window;
    target.addEventListener("scroll", onScroll, { passive: true });
    // 移动端可能因 resize 切换滚动主体，兜底监听 window
    if (isContainerScroll) window.addEventListener("scroll", onScroll, { passive: true });

    // 刷新/后续进入（或减少动态效果）：跳过开场动画，按钮直接显示
    if (readLoaderSkip()) {
      introDoneRef.current = true;
      // 回访没有开场动画，导航栏立即弹出
      window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
    }
    apply();

    return () => {
      target.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafId.current);
      cancelAnimationFrame(nudgeRaf.current);
    };
  }, []);

  useEffect(() => {
    if (showLoader || !videoUrl) return;

    type Connection = { saveData?: boolean; effectiveType?: string };
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    const shouldSaveData = connection?.saveData || connection?.effectiveType === "slow-2g" || connection?.effectiveType === "2g";
    if (!shouldSaveData) {
      const timer = setTimeout(() => setShouldLoadVideo(true), 0);
      return () => clearTimeout(timer);
    }
  }, [showLoader, videoUrl]);

  // 加载层显隐：用 useLayoutEffect 在浏览器首帧绘制前决定，
  // 避免内容在首访时于加载层淡入前闪现。
  // - 刷新/返回（sessionStorage 有 hero-loaded）：无 pre-loader、加载层立即卸载，内容直显。
  // - 首访：inline <head> 脚本已注入 #pre-loader 在 SSR 绘制期间盖住内容；
  //   此处设 loaderVisible=true（瞬时，无 transition）让 React 接管覆盖，移除 pre-loader。
  useLayoutEffect(() => {
    if (readLoaderSkip()) {
      // 减少动态效果的首访也走这里：记下已加载，并移除 <head> 注入的黑色 pre-loader
      sessionStorage.setItem("hero-loaded", "1");
      document.getElementById("pre-loader")?.remove();
      const frame = requestAnimationFrame(() => setShowLoader(false));
      return () => cancelAnimationFrame(frame);
    }
    // 首访：淡入加载层（200ms），pre-loader 在淡入完成后才移除，
    // 期间两者同为黑色，pre-loader 兜底盖住内容直到 React 加载层完全显形。
    const introFrame = requestAnimationFrame(() => {
      setLoaderVisible(true);
      setIntroPhase((phase) => resolvePendingIntroPhase(phase, loadTriggered.current));
    });
    setTimeout(() => {
      const p = document.getElementById("pre-loader");
      if (p) p.remove();
    }, 260);
    return () => cancelAnimationFrame(introFrame);
  }, []);

  // 开场轻推：复用滚轮的指数追逐动画通道，轻推一下示意可滑动，随后按钮淡入。
  // 仅首次进入触发。与滚轮体感完全一致（同一段 rAF 动画代码、同一 easing）。
  const playNudge = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 768px)").matches;
    const container = document.getElementById(SCROLL_CONTAINER_ID);
    if (reduce || mobile || !container) {
      finishIntro();
      return;
    }
    const peak = 320;
    const pauseMs = 500;
    const easing = 10; // 与滚轮一致

    const dispatch = (target: number) => {
      container.dispatchEvent(
        new CustomEvent("smooth-scroll-to", { detail: { target, easing } })
      );
    };
    const getY = () => container.scrollTop;

    let phase: "down" | "pause" | "up" = "down";
    let pauseStart = 0;
    // 容差：滚轮动画在差值 <0.5px 时判定结束
    const EPS = 1;
    dispatch(peak);

    const frame = (now: number) => {
      if (phase === "down") {
        if (Math.abs(getY() - peak) < EPS) {
          phase = "pause";
          pauseStart = now;
        }
      } else if (phase === "pause") {
        if (now - pauseStart >= pauseMs) {
          phase = "up";
          dispatch(0);
        }
      } else {
        if (Math.abs(getY()) < EPS) {
          finishIntro();
          return;
        }
      }
      nudgeRaf.current = requestAnimationFrame(frame);
    };
    nudgeRaf.current = requestAnimationFrame(frame);
  };

  const finishIntro = () => {
    introDoneRef.current = true;
    // 首页开场动画结束：通知导航栏弹出（任务：导航栏动画后显示）
    window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
    if (archiveLinksRef.current) {
      archiveLinksRef.current.style.transition = `opacity 600ms ease ${HERO_BUTTON_DELAY_MS}ms`;
      archiveLinksRef.current.style.opacity = "1";
      archiveLinksRef.current.style.pointerEvents = "auto";
      setTimeout(() => {
        if (archiveLinksRef.current) archiveLinksRef.current.style.transition = "";
      }, 900);
    }
    if (hintRef.current) {
      hintRef.current.style.transition = "opacity 700ms ease";
      hintRef.current.style.opacity = "1";
      setTimeout(() => {
        if (hintRef.current) hintRef.current.style.transition = "";
      }, 720);
    }
  };

  // 加载画面黑幕开始拉开：名字随幕布逐字升起
  const handleLoaderReveal = () => {
    if (loadTriggered.current) return;
    loadTriggered.current = true;
    sessionStorage.setItem("hero-loaded", "1");
    setIntroPhase("play");
  };

  // 黑幕完全拉开：卸载加载层，桌面端开始开场轻推
  const handleLoaderDone = () => {
    setShowLoader(false);
    playNudge();
  };

  return (
    <>
      {/* Full-screen loading overlay：黑幕本身由 LoadingScreen 拉开，这里只负责首帧淡入 */}
      {showLoader && (
        <div
          className="fixed inset-0 z-[9999]"
          style={{
            opacity: loaderVisible ? 1 : 0,
            transition: "opacity 200ms ease",
            pointerEvents: loaderVisible ? "auto" : "none",
          }}
        >
          <LoadingScreen onReveal={handleLoaderReveal} onDone={handleLoaderDone} />
        </div>
      )}

      <section id="hero" className="relative h-screen w-full overflow-hidden bg-[#0a0a0a]">
        {/* Background / Video Layer */}
        <div
          ref={videoWrapRef}
          className="absolute z-0"
          style={{
            top: "-10%",
            left: "-5%",
            right: "-5%",
            bottom: "-10%",
            willChange: "transform",
          }}
        >
          {videoUrl ? (
            <div
              ref={posterRef}
              className="absolute inset-0 w-full h-full bg-cover bg-center scale-110"
              style={{
                backgroundImage: `url(${JSON.stringify(effectivePosterUrl)})`,
                filter: "blur(4px) brightness(0.5)",
              }}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-neutral-900 to-[#0a0a0a]" />
          )}
          {shouldLoadVideo && videoUrl ? (
            <video
              ref={videoRef}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onCanPlay={() => setIsVideoReady(true)}
              className={`absolute inset-0 w-full h-full object-cover scale-110 transition-opacity duration-1000 ${
                isVideoReady ? "opacity-100" : "opacity-0"
              }`}
              style={{ filter: "blur(4px) brightness(0.5)" }}
              src={videoUrl}
            />
          ) : null}
        </div>

        {/* Halftone Texture Layer */}
        <div
          className="absolute inset-0 z-[3] pointer-events-none opacity-[0.5]"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(0,0,0,0.9) 0.3px, transparent 0.3px)",
            backgroundSize: "1.5px 1.5px",
            transform: "rotate(45deg) scale(3)",
          }}
        />

        {/* Mobile readability layer: keep the video full-bleed while grounding the primary actions. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-[68%] bg-gradient-to-t from-black/85 via-black/35 to-transparent md:hidden" />

        {/* Content Layer */}
        <div
          ref={contentRef}
          data-mobile-hero-primary="true"
          className="absolute bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] left-4 right-4 z-10 text-left md:bottom-28 md:left-20 md:right-auto"
        >
          <h1
            aria-label={siteConfig.name}
            data-hero-intro={introPhase}
            className="mb-3 overflow-hidden text-4xl font-normal leading-[1.08] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl 2xl:text-9xl"
            style={{ fontFamily: "var(--font-montserrat)" }}
          >
            {getHeroLetters(siteConfig.name).map(({ char, delayMs }, index) => (
              <span
                key={index}
                aria-hidden="true"
                className="hero-letter"
                style={{ "--intro-delay": `${delayMs}ms` } as CSSProperties}
              >
                {char}
              </span>
            ))}
          </h1>
          <p
            data-hero-intro={introPhase}
            className="hero-sub text-lg font-light text-neutral-400 sm:text-xl md:text-2xl lg:text-3xl xl:text-4xl"
            style={{ fontFamily: "var(--font-montserrat)", "--intro-delay": `${HERO_SUBTITLE_DELAY_MS}ms` } as CSSProperties}
          >
            {siteConfig.title}
          </p>
          <div
            data-hero-intro={introPhase}
            className="hero-sub"
            style={{ "--intro-delay": `${HERO_BUTTON_DELAY_MS}ms` } as CSSProperties}
          >
            <div className="mt-6 flex flex-wrap items-center gap-5 md:hidden" style={{ fontFamily: "var(--font-bitcount)" }}>
              <Link
                href="/works"
                className="inline-flex min-h-11 items-center gap-2 border border-neutral-400 px-4 py-2.5 text-[13px] tracking-[0.18em] text-neutral-200 transition-colors duration-300 hover:border-white hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
              >
                WORKS
                <ArrowUpRight aria-hidden="true" className="size-3" />
              </Link>
              <Link
                href="/news"
                className="inline-flex min-h-11 items-center gap-1.5 px-1 text-[13px] tracking-[0.2em] text-neutral-400 transition-colors duration-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none"
              >
                NEWS
                <ArrowUpRight aria-hidden="true" className="size-3" />
              </Link>
            </div>
          </div>
        </div>

        <div
          ref={archiveLinksRef}
          className="absolute bottom-28 right-24 z-10 hidden flex-col items-end gap-3 md:flex"
          style={{ fontFamily: "var(--font-bitcount)" }}
        >
          <Link
            href="/works"
            className="group inline-flex items-center gap-2 border border-neutral-400 px-5 py-3 text-sm tracking-[0.18em] text-neutral-200 transition-all duration-300 hover:border-white hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none lg:text-base xl:text-lg"
          >
            WORKS
            <ArrowUpRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none lg:size-4"
            />
          </Link>
          <Link
            href="/news"
            className="group inline-flex items-center gap-1.5 py-1 text-xs tracking-[0.2em] text-neutral-400 transition-colors duration-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none lg:text-sm"
          >
            NEWS
            <ArrowUpRight
              aria-hidden="true"
              className="size-3 transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
          </Link>
        </div>

        <div
          ref={hintRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 text-neutral-500 md:bottom-8"
        >
          <span className="text-[10px] tracking-[0.3em]" style={{ fontFamily: "var(--font-bitcount)" }}>
            SCROLL
          </span>
          <ChevronDown className="w-3.5 h-3.5 animate-bounce motion-reduce:animate-none" />
        </div>
      </section>
    </>
  );
}
