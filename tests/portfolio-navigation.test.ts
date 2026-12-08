import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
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

test("desktop and mobile navbar menus use pure cross-page links to Works and News", () => {
  const source = readFileSync(new URL("../components/navbar.tsx", import.meta.url), "utf8");
  const mobileMenuStart = source.indexOf("{mounted && (");
  assert.ok(mobileMenuStart > 0);
  assert.match(source, /\{ id: "works", href: "\/works", label: "WORKS" \}/);
  assert.match(source, /\{ id: "news", href: "\/news", label: "NEWS" \}/);
  assert.doesNotMatch(source, /#about|\/#works|\/#news|pending-scroll/);
  for (const menu of [source.slice(0, mobileMenuStart), source.slice(mobileMenuStart)]) {
    assert.match(menu, /NAV_ITEMS\.map\(/);
    assert.match(menu, /<Link[\s\S]*?href=\{item\.href\}/);
  }
});

test("navbar intro gating applies only to the works index", () => {
  assert.equal(shouldGateNavbarOnIntro("/"), false);
  assert.equal(shouldGateNavbarOnIntro("/works"), true);
  assert.equal(shouldGateNavbarOnIntro("/works/example"), false);
  assert.equal(shouldGateNavbarOnIntro("/news"), false);
  assert.equal(shouldGateNavbarOnIntro("/news/example"), false);
  assert.equal(shouldGateNavbarOnIntro("/login"), false);
  assert.equal(shouldGateNavbarOnIntro("/dashboard"), false);
});

test("navbar hiding applies only to the locked-screen HUD homepage", () => {
  assert.equal(shouldHideNavbar("/"), true);
  assert.equal(shouldHideNavbar("/works"), false);
  assert.equal(shouldHideNavbar("/works/example"), false);
  assert.equal(shouldHideNavbar("/news"), false);
  assert.equal(shouldHideNavbar("/news/example"), false);
});

test("navbar uses the homepage hide check alongside its admin check", () => {
  const source = readFileSync(new URL("../components/navbar.tsx", import.meta.url), "utf8");
  assert.match(source, /if\s*\(isAdminPath\(pathname\)\s*\|\|\s*shouldHideNavbar\(pathname\)\)\s*return null;/);
});

test("server notice shows only on the homepage", () => {
  assert.equal(shouldShowServerNotice("/"), true);
  assert.equal(shouldShowServerNotice("/works"), false);
  assert.equal(shouldShowServerNotice("/works/example"), false);
  assert.equal(shouldShowServerNotice("/news/example"), false);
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

test("desktop nav marks Works and News across their route trees", () => {
  assert.equal(getActiveNavSection("/works"), "works");
  assert.equal(getActiveNavSection("/works/abc"), "works");
  assert.equal(getActiveNavSection("/news"), "news");
  assert.equal(getActiveNavSection("/news/story"), "news");
  assert.equal(getActiveNavSection("/"), null);
});

test("scroll progress is clamped and safe on short pages", () => {
  assert.equal(getScrollProgress(0, 2000, 1000), 0);
  assert.equal(getScrollProgress(500, 2000, 1000), 0.5);
  assert.equal(getScrollProgress(1500, 2000, 1000), 1);
  assert.equal(getScrollProgress(-20, 2000, 1000), 0);
  assert.equal(getScrollProgress(0, 800, 1000), 0);
});

test("scroll progress line only shows on the works index", () => {
  assert.equal(shouldShowScrollProgress("/"), false);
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
