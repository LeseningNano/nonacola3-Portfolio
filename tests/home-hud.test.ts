import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HomeHudProps } from "../components/home-hud/home-hud";
import { siteConfig, socialLinks } from "../lib/config";
import { buildHudNewsItems, formatWorksCount } from "../lib/home-hud";
import type { PostItem } from "../lib/types";

const posts: PostItem[] = [
  {
    id: "article",
    title: "Release notes",
    body: "**Markdown** article body",
    tag: null,
    published: true,
    createdAt: "2026-12-05T12:00:00",
  },
  {
    id: "short",
    title: null,
    body: "A short update",
    tag: null,
    published: true,
    createdAt: "2026-12-04T12:00:00",
  },
  {
    id: "older",
    title: null,
    body: "An older update",
    tag: null,
    published: true,
    createdAt: "2026-12-03T12:00:00",
  },
];

test("HUD work count clamps invalid values, floors fractions, and pads to two digits", () => {
  const cases: [number, string][] = [
    [0, "00"],
    [7, "07"],
    [7.9, "07"],
    [12, "12"],
    [123, "123"],
    [-3, "00"],
    [NaN, "00"],
    [Infinity, "00"],
    [-Infinity, "00"],
  ];

  for (const [count, expected] of cases) {
    assert.equal(formatWorksCount(count), expected, String(count));
  }
});

test("HUD news shows two entries with dates, article titles and links, or short post text", () => {
  assert.deepEqual(buildHudNewsItems(posts), [
    { id: "article", kind: "article", date: "12.05", text: "Release notes", href: "/news/article" },
    { id: "short", kind: "short", date: "12.04", text: "A short update", href: null },
  ]);
});

test("HUD news accepts an explicit limit", () => {
  assert.deepEqual(buildHudNewsItems(posts, 3).map(({ id }) => id), ["article", "short", "older"]);
  assert.deepEqual(buildHudNewsItems(posts, 0), []);
});

async function renderHud(overrides: Partial<HomeHudProps> = {}) {
  assert.ok(existsSync("components/home-hud/home-hud.tsx"), "HomeHud component is missing");
  const { HomeHud } = await import("../components/home-hud/home-hud");
  return renderToStaticMarkup(createElement(HomeHud, {
    heroVideoUrl: "/hero.mp4",
    heroPosterUrl: null,
    worksCount: 7,
    newsItems: buildHudNewsItems(posts, 3),
    showreel: { showreelUrl: "/reel.mp4", videoType: "upload" },
    siteNotice: null,
    year: 2026,
    ...overrides,
  }));
}

test("HomeHud prerenders the viewport, poster, title, and primary actions", async () => {
  const markup = await renderHud();
  assert.match(markup, /min-h-\[100dvh\][^\"]*md:h-screen md:overflow-hidden/);
  assert.match(markup, /<h1[^>]*>nonacola3<\/h1>/);
  assert.match(markup, /hero-poster\.webp/);
  assert.match(markup, />LIVE REEL</);
  assert.match(markup, />NONACOLA3\.COM · 2026</);
  assert.doesNotMatch(markup, /<video\b/);
  assert.match(markup, /<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS<(?:(?!<\/a>).)*>07</);
  assert.match(markup, /<button[^>]*>(?:(?!<\/button>).)*>REEL</);
});

test("HomeHud spans the Works action and shows the news empty state without a reel", async () => {
  const markup = await renderHud({
    heroVideoUrl: null,
    newsItems: [],
    showreel: { showreelUrl: " ", videoType: "url" },
  });
  const worksLink = markup.match(/<a[^>]*href="\/works"[^>]*>/)?.[0] ?? "";
  assert.match(worksLink, /\bcol-span-2\b/);
  assert.doesNotMatch(markup, />REEL</);
  assert.match(markup, />PORTFOLIO</);
  assert.match(markup, />暂无动态。<\/p>/);
  assert.match(markup, /href="\/news"[^>]*>ALL/);
});

test("HomeHud renders two news entries with article and archive links", async () => {
  const markup = await renderHud();
  assert.match(markup, />NEWS FEED</);
  assert.match(markup, /<a[^>]*min-h-11 min-w-11[^>]*href="\/news"[^>]*>ALL/);
  assert.match(markup, /href="\/news\/article"/);
  assert.match(markup, />12\.05</);
  assert.match(markup, />Release notes</);
  assert.match(markup, />A short update</);
  assert.doesNotMatch(markup, /href="\/news\/short"|An older update/);
});

test("HomeHud prerenders the closed Info disclosure and all contact links", async () => {
  const markup = await renderHud();
  assert.match(markup, /<button[^>]*aria-expanded="false"[^>]*aria-controls="hud-info-panel"/);
  assert.match(markup, /id="hud-info-panel"[^>]*aria-hidden="true"[^>]*\binert=""/);
  assert.doesNotMatch(markup, /id="hud-info-panel"[^>]*md:absolute/);
  assert.match(markup, /a\.k\.a\. ナノナ/);
  assert.match(markup, /自我迭代中/);
  assert.ok(markup.includes(`href="mailto:${siteConfig.email}"`));
  assert.equal(socialLinks.length, 4);
  for (const { url, name } of socialLinks) {
    assert.ok(markup.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`));
    assert.ok(markup.includes(`>${name}</a>`));
  }
});

test("HudInfoDrawer renders expanded in-flow without overlaying desktop actions", async () => {
  const { HudInfoDrawer } = await import("../components/home-hud/hud-info-drawer");
  const openMarkup = renderToStaticMarkup(createElement(HudInfoDrawer, { open: true, onOpenChange: () => {} }));
  assert.match(openMarkup, /aria-expanded="true"/);
  assert.match(openMarkup, /id="hud-info-panel"[^>]*aria-hidden="false"/);
  assert.doesNotMatch(openMarkup, /\binert=/);
  assert.match(openMarkup, /grid-rows-\[1fr\] opacity-100/);
  assert.doesNotMatch(openMarkup, /md:absolute/);
});

test("Info handles Escape, click-safe outside dismissal, and unavailable or rejected clipboard writes", () => {
  const path = "components/home-hud/hud-info-drawer.tsx";
  assert.ok(existsSync(path), "HudInfoDrawer component is missing");
  const source = readFileSync(path, "utf8");
  assert.match(source, /event\.key\s*!==\s*"Escape"/);
  assert.match(source, /triggerRef\.current\?\.focus\(\)/);
  assert.match(source, /document\.addEventListener\("pointerdown"/);
  assert.match(source, /document\.addEventListener\("click"/);
  assert.match(source, /\.contains\(event\.target\)/);
  assert.match(source, /if \(!navigator\.clipboard\) return;/);
  assert.match(source, /try\s*\{[^}]*await navigator\.clipboard\.writeText\(siteConfig\.email\);\s*\}\s*catch/);
  assert.match(source, /clearTimeout\(/);
});

test("ShowreelModal exposes dialog semantics, close label, focus trap, and background inertness", async () => {
  const { ShowreelModal } = await import("../components/showreel-modal");
  const markup = renderToStaticMarkup(
    createElement(ShowreelModal, {
      onClose: () => {},
      initialShowreel: { showreelUrl: "/reel.mp4", videoType: "upload" },
    }),
  );
  assert.match(markup, /role="dialog"/);
  assert.match(markup, /aria-modal="true"/);
  assert.match(markup, /aria-label="Showreel"/);
  assert.match(markup, /<button[^>]*type="button"[^>]*aria-label="Close showreel"/);

  const modalSource = readFileSync("components/showreel-modal.tsx", "utf8");
  assert.match(modalSource, /closeButtonRef\.current\?\.focus\(\)/);
  assert.match(modalSource, /previousFocus\.focus\(\)/);
  assert.match(modalSource, /e\.key !== "Tab"/);

  const hudSource = readFileSync("components/home-hud/home-hud.tsx", "utf8");
  assert.match(hudSource, /inert=\{showShowreel\}/);
});

test("/v2 is a static noindex preview and passes only a count and formatted news to HomeHud", () => {
  const path = "app/v2/page.tsx";
  assert.ok(existsSync(path), "/v2 page is missing");
  const source = readFileSync(path, "utf8");
  assert.match(source, /export const dynamic = "force-static";/);
  assert.match(source, /export const revalidate = 300;/);
  assert.match(source, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.match(source, /const worksCount = videos\.length;/);
  assert.match(source, /createdAt:\s*new Date\(post\.createdAt\)\.toISOString\(\)/);
  assert.doesNotMatch(source, /post\.createdAt\.toISOString\(\)/);
  assert.match(source, /const newsItems = buildHudNewsItems\(serializedPosts\);/);
  const hud = source.match(/<HomeHud\b[\s\S]*?\/>/)?.[0] ?? "";
  assert.match(hud, /worksCount=\{worksCount\}/);
  assert.match(hud, /newsItems=\{newsItems\}/);
  assert.match(hud, /year=\{new Date\(\)\.getFullYear\(\)\}/);
  assert.doesNotMatch(hud, /\b(?:videos|posts)=\s*\{/);
});
