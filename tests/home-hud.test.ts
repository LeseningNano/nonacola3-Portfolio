import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HomeHudProps } from "../components/home-hud/home-hud";
import { siteConfig, socialLinks } from "../lib/config";
import { buildHudLatestWorks, buildHudNewsItems, formatWorksCount } from "../lib/home-hud";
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

const sampleVideos = [
  {
    id: "work-old",
    title: "Older Work",
    category: "PV",
    thumbnail: null,
    date: "2024-03-01T00:00:00.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "work-newest",
    title: "Newest MV",
    category: "MV",
    thumbnail: "https://kq4mwotlyfyzycmp.public.blob.vercel-storage.com/thumb-newest.webp",
    date: new Date("2026-11-20T00:00:00.000Z"),
    createdAt: new Date("2026-11-21T00:00:00.000Z"),
  },
  {
    id: "work-second",
    title: "Recent Cut",
    category: "MAD",
    thumbnail: "/local-thumb.webp",
    date: null,
    createdAt: "2026-10-15T00:00:00.000Z",
  },
];

test("HUD latest works selects two newest videos by date or createdAt and proxies Blob thumbnails", () => {
  assert.deepEqual(buildHudLatestWorks(sampleVideos), [
    {
      id: "work-newest",
      title: "Newest MV",
      thumbnail: "/media/thumbnail?url=https%3A%2F%2Fkq4mwotlyfyzycmp.public.blob.vercel-storage.com%2Fthumb-newest.webp",
      meta: "2026 · MV",
      href: "/works/work-newest?from=home",
    },
    {
      id: "work-second",
      title: "Recent Cut",
      thumbnail: "/local-thumb.webp",
      meta: "MAD",
      href: "/works/work-second?from=home",
    },
  ]);
  assert.deepEqual(buildHudLatestWorks(sampleVideos, 0), []);
});

async function renderHud(overrides: Partial<HomeHudProps> = {}) {
  assert.ok(existsSync("components/home-hud/home-hud.tsx"), "HomeHud component is missing");
  const { HomeHud } = await import("../components/home-hud/home-hud");
  return renderToStaticMarkup(createElement(HomeHud, {
    heroVideoUrl: "/hero.mp4",
    heroPosterUrl: null,
    worksCount: 7,
    latestWorks: buildHudLatestWorks(sampleVideos),
    newsItems: buildHudNewsItems(posts, 3),
    showreel: { showreelUrl: "/reel.mp4", videoType: "upload" },
    siteNotice: null,
    ...overrides,
  }));
}

test("HomeHud prerenders the viewport, black fade-in veil, non-selectable HUD, left title+actions, and right stack", async () => {
  const markup = await renderHud();
  assert.match(markup, /<main[^>]*select-none[^>]*min-h-\[100dvh\]|<main[^>]*min-h-\[100dvh\][^\"]*select-none[^\"]*md:h-dvh md:overflow-hidden/);
  assert.match(markup, /class="hud-feed md:overflow-y-auto"/);
  assert.match(markup, /data-hud-intro-veil="true"[^>]*hud-black-fade-in/);
  assert.match(markup, /env\(safe-area-inset-top\)/);
  assert.match(markup, /<h1[^>]*whitespace-nowrap[^>]*clamp\([^)]*\)[^>]*>nonacola3<\/h1>/);
  assert.match(markup, /data-hud-zone="left"[^>]*min-h-\[100dvh\][^\"]*md:min-h-0 md:w-fit/);
  assert.match(markup, />LATEST · NEWS · INFO</);
  assert.match(markup, /data-hud-zone="right"[^>]*data-mobile-revealed="false"[^>]*md:translate-y-0[^>]*md:opacity-100[^>]*translate-y-8 opacity-0/);
  assert.match(markup, /data-hud-dim-scrim="true"[^>]*opacity-0/);
  assert.doesNotMatch(markup, /brightness\(0\.45\)/);
  assert.match(markup, /hero-poster\.webp/);
  assert.doesNotMatch(markup, />LIVE REEL<|>PORTFOLIO<|NONACOLA3\.COM/);
  assert.doesNotMatch(markup, /<video\b/);
  assert.match(markup, /<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS<(?:(?!<\/a>).)*>07</);
  assert.doesNotMatch(markup, /data-hud-event-cobrand|data-hud-event-cta|>NEW</);
  const worksButton = markup.match(/<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS</)?.[0] ?? "";
  assert.match(worksButton, /bg-white\/95/);
  assert.match(markup, /<button[^>]*>(?:(?!<\/button>).)*>REEL</);
  assert.match(markup, />LATEST WORKS</);
  assert.match(markup, /href="\/works\/work-newest\?from=home"/);
  assert.match(markup, /data-vt-id="work-newest"/);
  assert.match(markup, /Newest MV/);
  assert.match(markup, /href="\/works\/work-second\?from=home"/);
  assert.match(markup, /Recent Cut/);

  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /@keyframes hud-black-fade-in/);
  assert.match(css, /\.hud-black-fade-in\s*\{/);
  assert.match(css, /prefers-reduced-motion[\s\S]*\.hud-black-fade-in[\s\S]*display:\s*none/);

  // Verify ordering: h1 -> WORKS/REEL (left cluster) -> LATEST WORKS -> NEWS FEED -> INFO
  const h1Index = markup.indexOf(">nonacola3</h1>");
  const worksActionIndex = markup.indexOf(">WORKS<");
  const latestWorksIndex = markup.indexOf(">LATEST WORKS<");
  const newsFeedIndex = markup.indexOf(">NEWS FEED<");
  const infoIndex = markup.indexOf(">INFO<");
  assert.ok(h1Index > -1 && worksActionIndex > h1Index, "WORKS action should follow nonacola3 on the left");
  assert.ok(latestWorksIndex > worksActionIndex, "LATEST WORKS should appear in the right stack after left actions");
  assert.ok(newsFeedIndex > latestWorksIndex, "LATEST WORKS should sit above NEWS FEED");
  assert.ok(infoIndex > newsFeedIndex, "INFO should sit below NEWS FEED");
});

test("the home ID stays accessible while its decorative ink draws once after the veil", async () => {
  const markup = await renderHud();
  const ink = markup.match(/>nonacola3<\/h1>(<svg[^>]*hud-id-ink[\s\S]*?<\/svg>)/)?.[1] ?? "";
  assert.match(ink, /aria-hidden="true"/);
  assert.match(ink, /pointer-events-none/);
  assert.doesNotMatch(ink, /hud-id-note-compact/);
  const delays = [...ink.matchAll(/animation-delay:(\d+)ms/g)].map(match => Number(match[1]));
  assert.ok(delays.length > 1 && delays[0] >= 750);
  assert.ok(delays.every((delay, index) => !index || delay > delays[index - 1]));
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.hud-id-ink path\s*\{[^}]*animation-name: hud-id-draw/);
});

test("HomeHud spans the Works action and shows empty states without a reel, works, or news", async () => {
  const markup = await renderHud({
    heroVideoUrl: null,
    latestWorks: [],
    newsItems: [],
    showreel: { showreelUrl: " ", videoType: "url" },
  });
  const worksLink = markup.match(/<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS</)?.[0] ?? "";
  assert.match(worksLink, /\bcol-span-2\b/);
  assert.doesNotMatch(markup, />REEL</);
  assert.match(markup, />暂无作品。<\/p>/);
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
  assert.match(markup, /id="hud-info-panel"[^>]*aria-hidden="true"[^>]*\binert=""[^>]*select-text/);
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
  assert.match(markup, /max-h-\[calc\(100dvh-6rem\)\]/);

  const modalSource = readFileSync("components/showreel-modal.tsx", "utf8");
  assert.match(modalSource, /closeButtonRef\.current\?\.focus\(\)/);
  assert.match(modalSource, /previousFocus\.focus\(\)/);
  assert.match(modalSource, /e\.key !== "Tab"/);

  const hudSource = readFileSync("components/home-hud/home-hud.tsx", "utf8");
  assert.match(hudSource, /inert=\{showShowreel\}/);
});

test("/ is the static HUD homepage without noindex and passes only slim props to HomeHud", () => {
  assert.equal(existsSync("app/v2/page.tsx"), false, "/v2 preview route should be removed");
  const path = "app/page.tsx";
  assert.ok(existsSync(path), "/ page is missing");
  const source = readFileSync(path, "utf8");
  assert.match(source, /export const dynamic = "force-static";/);
  assert.match(source, /export const revalidate = 86400;/);
  assert.doesNotMatch(source, /robots:\s*\{\s*index:\s*false/);
  assert.match(source, /const worksCount = videos\.length;/);
  assert.match(source, /const latestWorks = buildHudLatestWorks\(videos\);/);
  assert.match(source, /createdAt:\s*new Date\(post\.createdAt\)\.toISOString\(\)/);
  assert.doesNotMatch(source, /post\.createdAt\.toISOString\(\)/);
  assert.match(source, /const newsItems = buildHudNewsItems\(serializedPosts\);/);
  const hud = source.match(/<HomeHud\b[\s\S]*?\/>/)?.[0] ?? "";
  assert.match(hud, /worksCount=\{worksCount\}/);
  assert.match(hud, /latestWorks=\{latestWorks\}/);
  assert.match(hud, /newsItems=\{newsItems\}/);
  assert.match(hud, /event=\{ACTIVE_HOME_EVENT\}/);
  assert.doesNotMatch(hud, /\b(?:videos|posts)=\s*\{/);

  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.doesNotMatch(layout, /pre-loader|hero-loaded/);

  assert.equal(existsSync("app/loading.tsx"), false, "root app/loading.tsx should be removed so static / never emits a loading. Suspense fallback");
  assert.equal(existsSync("app/(admin)/dashboard/loading.tsx"), true, "dashboard loading.tsx must remain intact");
  assert.match(source, /import \{ preload \} from "react-dom";/);
  assert.match(source, /preload\([^,]+,\s*\{\s*as:\s*"image",\s*fetchPriority:\s*"high"\s*\}\)/);
});

test("HomeHud renders text co-brand, internal CTA, accent theme, NEW badge, and demotes WORKS when event is active", async () => {
  const markup = await renderHud({
    event: {
      id: "ep01",
      railLabel: "NEW DROP // EP.01",
      accent: "#ff4655",
      accentForeground: "#ffffff",
      coBrand: { type: "text", kicker: "FEATURED RELEASE", title: "AFTERGLOW" },
      cta: { label: "WATCH NEW · 《AFTERGLOW》", href: "/works/work-newest" },
      featuredWorkId: "work-newest",
      heroPosterUrl: "/events/ep01-poster.webp",
    },
  });

  assert.match(markup, /--hud-accent:#ff4655/);
  assert.match(markup, /--hud-accent-fg:#ffffff/);
  assert.match(markup, /ep01-poster\.webp/);
  assert.match(markup, /data-hud-event-cobrand="text"/);
  assert.match(markup, /hud-id-note-compact/);
  assert.match(markup, />FEATURED RELEASE</);
  assert.match(markup, />AFTERGLOW</);
  assert.match(markup, /data-hud-event-cta="internal"[^>]*href="\/works\/work-newest"/);
  assert.match(markup, />WATCH NEW · 《AFTERGLOW》</);
  assert.match(markup, /data-vt-id="work-newest"[^>]*>(?:(?!<\/a>).)*>NEW</);
  const worksButton = markup.match(/<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS</)?.[0] ?? "";
  assert.doesNotMatch(worksButton, /bg-white\/95/);
  assert.match(worksButton, /bg-\[#0a0a0d\]\/72/);
});

test("HomeHud supports custom transparent logo co-brand and external https CTA", async () => {
  const markup = await renderHud({
    event: {
      id: "ep02",
      railLabel: "LIMITED EVENT // 02",
      accent: "#38bdf8",
      accentForeground: "#04131c",
      coBrand: {
        type: "image",
        src: "/events/afterglow-logo.svg",
        alt: "Afterglow Logo",
        width: 320,
        height: 96,
      },
      cta: { label: "WATCH ON BILIBILI", href: "https://www.bilibili.com/video/BV1test" },
    },
  });

  assert.match(markup, /data-hud-event-cobrand="image"/);
  assert.match(markup, /alt="Afterglow Logo"/);
  assert.match(markup, /src="\/events\/afterglow-logo\.svg"/);
  assert.match(markup, /data-hud-event-cta="external"/);
  assert.match(markup, /href="https:\/\/www\.bilibili\.com\/video\/BV1test"/);
  assert.match(markup, /target="_blank" rel="noopener noreferrer"/);

  const remotePngMarkup = await renderHud({
    event: {
      id: "ep03",
      railLabel: "EVENT // 03",
      accent: "#bef264",
      accentForeground: "#0c1404",
      coBrand: {
        type: "image",
        src: "https://cdn.example.com/events/logo.png",
        alt: "Remote Logo",
        width: 240,
        height: 80,
      },
      cta: { label: "WATCH", href: "/works/work-newest" },
    },
  });
  assert.match(remotePngMarkup, /src="https:\/\/cdn\.example\.com\/events\/logo\.png"/);
  assert.doesNotMatch(remotePngMarkup, /\/_next\/image\?url=https%3A%2F%2Fcdn\.example\.com/);
});

test("HomeHud omits invalid event co-brand and unsafe CTA hrefs cleanly", async () => {
  const markup = await renderHud({
    event: {
      id: "unsafe",
      railLabel: "EVENT",
      accent: "invalid",
      accentForeground: "invalid",
      coBrand: { type: "text", title: "   " },
      cta: { label: "Click", href: "javascript:alert(1)" },
    },
  });

  assert.doesNotMatch(markup, /data-hud-event-cobrand|data-hud-event-cta|javascript:/);
  const worksButton = markup.match(/<a[^>]*href="\/works"[^>]*>(?:(?!<\/a>).)*>WORKS</)?.[0] ?? "";
  assert.match(worksButton, /bg-white\/95/);
});
