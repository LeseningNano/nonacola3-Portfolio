import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { HeroVideo } from "../components/hero-video";
import { VideoGrid } from "../components/video-grid";
import { RelatedWorkCardsView } from "../components/related-work-cards";
import {
  closeMobileMenuOnDesktop,
  remeasureWhenFontsReady,
  subscribeToDesktopMenuClose,
} from "../components/navbar";
import {
  getActiveNavSection,
  getScrollProgress,
  shouldGateNavbarOnIntro,
  shouldHideNavbar,
  shouldShowScrollProgress,
  shouldShowServerNotice,
  shouldUseBlackTransition,
} from "../lib/portfolio-navigation";
import type { VideoRow } from "../lib/types";

const sampleVideo: VideoRow = {
  id: "v1",
  title: "Sample work",
  description: null,
  summary: null,
  role: null,
  tools: null,
  category: "",
  embedUrl: "",
  thumbnail: null,
  featured: false,
  order: 0,
  date: null,
};

test("homepage hero shows a scroll hint beside the archive entries", () => {
  const markup = renderToStaticMarkup(createElement(HeroVideo, { videoUrl: null }));

  assert.match(markup, /SCROLL/);
  assert.match(markup, /animate-bounce/);
  assert.match(markup, /motion-reduce:animate-none/);
});

test("homepage Hero supports a custom poster and retains the bundled fallback", () => {
  const custom = renderToStaticMarkup(createElement(HeroVideo, {
    videoUrl: "https://example.com/hero.mp4",
    posterUrl: "https://example.com/custom-poster.webp",
  }));
  const empty = renderToStaticMarkup(createElement(HeroVideo, {
    videoUrl: "https://example.com/hero.mp4",
    posterUrl: null,
  }));
  const blank = renderToStaticMarkup(createElement(HeroVideo, {
    videoUrl: "https://example.com/hero.mp4",
    posterUrl: "   ",
  }));

  assert.match(custom, /https:\/\/example\.com\/custom-poster\.webp/);
  assert.match(empty, /hero-poster\.webp/);
  assert.match(blank, /hero-poster\.webp/);
});

test("homepage hero groups identity and archive entries over a mobile bottom gradient", () => {
  const markup = renderToStaticMarkup(createElement(HeroVideo, { videoUrl: null }));

  assert.match(markup, /data-mobile-hero-primary="true"/);
  assert.match(markup, /bg-gradient-to-t/);
  assert.match(markup, /from-black\/85/);
  assert.doesNotMatch(markup, /top-\[40%\]/);
  assert.match(markup, /md:bottom-28/);
});

test("homepage works section links to the works index page", () => {
  const markup = renderToStaticMarkup(
    createElement(VideoGrid, { videos: [sampleVideo] })
  );

  assert.match(markup, /href="\/works"/);
  assert.match(markup, /ALL WORKS/);
});

test("desktop and mobile navbar menus include Works in the homepage section anchors", () => {
  const source = readFileSync(new URL("../components/navbar.tsx", import.meta.url), "utf8");
  const mobileMenuStart = source.indexOf("{mounted && (");
  assert.ok(mobileMenuStart > 0);
  assert.match(source, /\{ id: "works", label: "WORKS" \}/);
  for (const menu of [source.slice(0, mobileMenuStart), source.slice(mobileMenuStart)]) {
    assert.match(menu, /SECTIONS\.map\(/);
    assert.match(menu, /<a\s+key=\{s\.id\}[\s\S]*?href=\{\`\/#\$\{s\.id\}\`\}\s+onClick=\{\(event\) => handleSectionClick\(event, s\.id\)\}/);
    assert.doesNotMatch(menu, /s\.id === "works"|href="\/works"|primaryItem/);
  }
});

test("navbar intro gating applies only to the homepage and works index", () => {
  assert.equal(shouldGateNavbarOnIntro("/"), true);
  assert.equal(shouldGateNavbarOnIntro("/works"), true);
  assert.equal(shouldGateNavbarOnIntro("/works/example"), false);
  assert.equal(shouldGateNavbarOnIntro("/news/example"), false);
  assert.equal(shouldGateNavbarOnIntro("/login"), false);
  assert.equal(shouldGateNavbarOnIntro("/dashboard"), false);
});

test("navbar hiding applies only to the v2 route tree", () => {
  assert.equal(shouldHideNavbar("/v2"), true);
  assert.equal(shouldHideNavbar("/v2/preview"), true);
  assert.equal(shouldHideNavbar("/"), false);
  assert.equal(shouldHideNavbar("/works"), false);
  assert.equal(shouldHideNavbar("/v20"), false);
});

test("navbar uses the v2 route check alongside its existing admin check", () => {
  const source = readFileSync(new URL("../components/navbar.tsx", import.meta.url), "utf8");
  assert.match(source, /if\s*\(isAdminPath\(pathname\)\s*\|\|\s*shouldHideNavbar\(pathname\)\)\s*return null;/);
});

test("server notice shows only on the homepage", () => {
  assert.equal(shouldShowServerNotice("/"), true);
  assert.equal(shouldShowServerNotice("/works"), false);
  assert.equal(shouldShowServerNotice("/works/example"), false);
  assert.equal(shouldShowServerNotice("/news/example"), false);
});

test("homepage work cards carry a home return source", () => {
  const markup = renderToStaticMarkup(createElement(VideoGrid, { videos: [sampleVideo] }));

  assert.match(markup, /href="\/works\/v1\?from=home"/);
});

test("related work links preserve the homepage source across detail pages", () => {
  for (const [search, expectedHref] of [
    ["from=home", "/works/v1?from=home"],
    ["", "/works/v1"],
    ["from=works", "/works/v1"],
  ]) {
    const markup = renderToStaticMarkup(
      createElement(
        SearchParamsContext.Provider,
        { value: new URLSearchParams(search) },
        createElement(RelatedWorkCardsView, { works: [sampleVideo], from: new URLSearchParams(search).get("from") }),
      ),
    );

    assert.ok(markup.includes(`href="${expectedHref}"`), `related link for ?${search}`);
  }
});

test("Dashboard navigation never uses the global black transition", () => {
  for (const [from, to] of [
    ["/dashboard/works", "/dashboard/news"],
    ["/dashboard/settings", "/"],
    ["/", "/dashboard/media"],
    ["/login", "/dashboard"],
    ["/dashboard", "/works"],
  ]) {
    assert.equal(shouldUseBlackTransition(from, to), false, `${from} → ${to}`);
  }
});

test("public page navigation still uses the existing black transition", () => {
  assert.equal(shouldUseBlackTransition("/works", "/news/example"), true);
  assert.equal(shouldUseBlackTransition("/", "/works"), true);
  assert.equal(shouldUseBlackTransition("/dashboard-preview", "/works"), true);
});

test("desktop nav marks Works throughout the Works route tree", () => {
  assert.equal(getActiveNavSection("/works", {}, 0, 800), "works");
  assert.equal(getActiveNavSection("/works/abc", {}, 0, 800), "works");
  assert.equal(getActiveNavSection("/news/abc", { works: 0 }, 5000, 800), "news");
});

test("desktop nav marks News on its archive and article routes", () => {
  assert.equal(getActiveNavSection("/news", {}, 0, 800), "news");
  assert.equal(getActiveNavSection("/news/story", {}, 0, 800), "news");
});

test("homepage nav follows the section crossing 40% of the viewport", () => {
  const tops = { works: 900, news: 2400, about: 3000 };
  assert.equal(getActiveNavSection("/", tops, 0, 1000), null);
  assert.equal(getActiveNavSection("/", tops, 600, 1000), "works");
  assert.equal(getActiveNavSection("/", tops, 2100, 1000), "news");
  assert.equal(getActiveNavSection("/", tops, 2700, 1000), "about");
});

test("homepage nav tolerates missing sections", () => {
  assert.equal(getActiveNavSection("/", { works: 900, about: 3000 }, 2100, 1000), "works");
  assert.equal(getActiveNavSection("/", {}, 2100, 1000), null);
});

test("scroll progress is clamped and safe on short pages", () => {
  assert.equal(getScrollProgress(0, 2000, 1000), 0);
  assert.equal(getScrollProgress(500, 2000, 1000), 0.5);
  assert.equal(getScrollProgress(1500, 2000, 1000), 1);
  assert.equal(getScrollProgress(-20, 2000, 1000), 0);
  assert.equal(getScrollProgress(0, 800, 1000), 0);
});

test("scroll progress line only shows on the homepage and works index", () => {
  assert.equal(shouldShowScrollProgress("/"), true);
  assert.equal(shouldShowScrollProgress("/works"), true);
  assert.equal(shouldShowScrollProgress("/works/abc"), false);
  assert.equal(shouldShowScrollProgress("/news/abc"), false);
  assert.equal(shouldShowScrollProgress("/dashboard"), false);
});

test("navbar uses inline desktop links and keeps the mobile menu", () => {
  const source = readFileSync(new URL("../components/navbar.tsx", import.meta.url), "utf8");
  assert.match(source, /hidden items-center gap-10 md:flex/);
  assert.match(source, /md:hidden/);
  assert.match(source, /getActiveNavSection/);
  assert.match(source, /getScrollProgress/);
  assert.match(source, /shouldShowScrollProgress/);
  assert.match(source, /aria-current/);
  assert.match(source, /motion-reduce:transition-none/);
  // 桌面右侧抽屉与遮罩已移除
  assert.doesNotMatch(source, /w-1\/4 min-w-\[320px\]/);
});

test("desktop resize clears menu timers, animation frames, state, and scroll lock", () => {
  const calls: string[] = [];
  closeMobileMenuOnDesktop(true, {
    clearTimer: () => calls.push("timer"),
    cancelFrame: () => calls.push("frame"),
    setOpen: (open) => calls.push(`open:${open}`),
    setMounted: (mounted) => calls.push(`mounted:${mounted}`),
    unlockScroll: () => calls.push("unlock"),
  });

  assert.deepEqual(calls, ["timer", "frame", "open:false", "mounted:false", "unlock"]);
});

test("desktop resize subscription reacts only to desktop and removes its listener", () => {
  let matches = false;
  let listener: (() => void) | undefined;
  let removed = false;
  let closed = 0;
  const media = {
    get matches() { return matches; },
    addEventListener: (_type: "change", callback: () => void) => { listener = callback; },
    removeEventListener: (_type: "change", callback: () => void) => { removed = callback === listener; },
  } as unknown as MediaQueryList;
  const unsubscribe = subscribeToDesktopMenuClose(media, () => { closed += 1; });

  matches = true;
  listener?.();
  unsubscribe();

  assert.equal(closed, 1);
  assert.equal(removed, true);
});

test("font-ready remeasurement runs after font loading and respects cleanup", async () => {
  let resolveReady!: (fonts: FontFaceSet) => void;
  const ready = new Promise<FontFaceSet>((resolve) => { resolveReady = resolve; });
  let measurements = 0;
  const cancel = remeasureWhenFontsReady({ ready }, () => { measurements += 1; });
  resolveReady({} as FontFaceSet);
  await ready;
  await Promise.resolve();
  assert.equal(measurements, 1);

  let resolveCancelled!: (fonts: FontFaceSet) => void;
  const cancelledReady = new Promise<FontFaceSet>((resolve) => { resolveCancelled = resolve; });
  const cancelPending = remeasureWhenFontsReady({ ready: cancelledReady }, () => { measurements += 1; });
  cancelPending();
  resolveCancelled({} as FontFaceSet);
  await cancelledReady;
  await Promise.resolve();
  assert.equal(measurements, 1);
  cancel();
});

test("homepage nav marks the last section once the page bottom is reached", () => {
  const tops = { works: 900, news: 2400, about: 3000 };
  // 视口较高时 about 上沿到不了 40% 线，但滚到底时应高亮 ABOUT
  assert.equal(getActiveNavSection("/", tops, 2400, 1100, 3500), "about");
  assert.equal(getActiveNavSection("/", tops, 2300, 1100, 3500), "news");
  assert.equal(getActiveNavSection("/", { works: 900, news: 2400 }, 2400, 1100, 3500), "news");
  // 页面比视口还短时不算「到底」，仍停在 Hero
  assert.equal(getActiveNavSection("/", tops, 0, 1000, 900), null);
});
