# Home HUD Event Slot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a code-driven release-event slot (`ACTIVE_HOME_EVENT = null` by default) to the `/v2` game HUD homepage supporting custom transparent logo/text co-branding, restrained accent-color atmosphere, optional backdrop override, and a direct watch CTA.

**Architecture:** Isolate event types, sanitization, and the single `ACTIVE_HOME_EVENT` toggle in a pure module `lib/home-event.ts`, then wire it as an optional prop into `HomeHud` via `app/v2/page.tsx` without touching Prisma schema, admin pages, or legacy `/`.

**Tech Stack:** Next.js 16.2.9 App Router, React 19, TypeScript, Tailwind CSS 4, `node:test` + `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-05-home-hud-event-slot-design.md`

## Global Constraints

- Keep `app/v2/page.tsx` static (`export const dynamic = "force-static"; export const revalidate = 300;`) with `robots: { index: false, follow: false }`.
- Default `ACTIVE_HOME_EVENT` MUST be `null`, producing zero visual or DOM differences when disabled.
- Do not modify Prisma schema, `/dashboard/settings`, or legacy `/`.
- Preserve 2K scaling, resting scrim + hover dim, mobile two-stage scroll reveal, and desktop flush title-to-button alignment (`md:w-fit`).
- `cta.href` MUST allow only same-origin relative paths (`/` but not `//`) or `https://` external URLs.

## Review Focus

- Unsafe `cta.href` (`javascript:`, `http://`, protocol-relative `//example.com`) must be rejected so no unsafe link renders.
- Blank `coBrand` (`image` with empty `src` or non-positive width/height; `text` with empty `title`) must omit the co-brand and vertical divider instead of showing an orphan separator.
- Non-hex `accent` or `accentForeground` values must fall back safely to `#ffffff` / `#0a0a0a` without injecting arbitrary CSS.
- Blank or omitted `event.heroVideoUrl` / `event.heroPosterUrl` must fall back to the DB Hero media rather than blanking the backdrop.
- Disabled state (`event = null`) must render zero event-only elements (`data-hud-event-cobrand`, `data-hud-event-cta`, `NEW` badge) and keep `WORKS` in solid white primary style.

---

### Task 1: Event config module and sanitization (`lib/home-event.ts`)

**Files:**
- Create: `lib/home-event.ts`
- Test: `tests/home-event.test.ts`

**Interfaces:**
- Consumes: none (pure TypeScript module)
- Produces:
  - `export type HomeEventCoBrand = { type: "image"; src: string; alt: string; width: number; height: number } | { type: "text"; kicker?: string; title: string }`
  - `export interface HomeEventConfig { id: string; railLabel: string; accent: string; accentForeground: string; coBrand: HomeEventCoBrand; cta: { label: string; href: string }; featuredWorkId?: string; heroVideoUrl?: string | null; heroPosterUrl?: string | null }`
  - `export interface ResolvedHomeEvent { id: string; railLabel: string; accent: string; accentForeground: string; coBrand: HomeEventCoBrand | null; cta: { label: string; href: string; external: boolean } | null; featuredWorkId: string | null; heroVideoUrl: string | null; heroPosterUrl: string | null }`
  - `export const ACTIVE_HOME_EVENT: HomeEventConfig | null = null`
  - `export function resolveHomeEventHref(href: string): { href: string; external: boolean } | null`
  - `export function resolveActiveHomeEvent(event: HomeEventConfig | null | undefined): ResolvedHomeEvent | null`

- [ ] **Step 1: Write the failing tests in `tests/home-event.test.ts`**

```ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVE_HOME_EVENT,
  resolveActiveHomeEvent,
  resolveHomeEventHref,
  type HomeEventConfig,
} from "../lib/home-event";

test("ACTIVE_HOME_EVENT defaults to null", () => {
  assert.equal(ACTIVE_HOME_EVENT, null);
  assert.equal(resolveActiveHomeEvent(null), null);
});

test("resolveHomeEventHref allows internal / paths and https URLs only", () => {
  assert.deepEqual(resolveHomeEventHref("/works/abc"), { href: "/works/abc", external: false });
  assert.deepEqual(resolveHomeEventHref("https://www.bilibili.com/video/BV1xx"), {
    href: "https://www.bilibili.com/video/BV1xx",
    external: true,
  });
  assert.equal(resolveHomeEventHref("//evil.example/path"), null);
  assert.equal(resolveHomeEventHref("javascript:alert(1)"), null);
  assert.equal(resolveHomeEventHref("http://insecure.example"), null);
  assert.equal(resolveHomeEventHref("   "), null);
});

test("resolveActiveHomeEvent normalizes valid config and sanitizes invalid colors, coBrand, and media", () => {
  const valid: HomeEventConfig = {
    id: "ep01",
    railLabel: " NEW DROP // EP.01 ",
    accent: "#ff4655",
    accentForeground: "#ffffff",
    coBrand: { type: "image", src: "/events/ep01-logo.png", alt: "Afterglow", width: 320, height: 96 },
    cta: { label: "WATCH NEW · 《AFTERGLOW》", href: "/works/w1" },
    featuredWorkId: "w1",
    heroVideoUrl: "  ",
    heroPosterUrl: "/events/ep01-poster.webp",
  };
  const resolved = resolveActiveHomeEvent(valid);
  assert.deepEqual(resolved, {
    id: "ep01",
    railLabel: "NEW DROP // EP.01",
    accent: "#ff4655",
    accentForeground: "#ffffff",
    coBrand: { type: "image", src: "/events/ep01-logo.png", alt: "Afterglow", width: 320, height: 96 },
    cta: { label: "WATCH NEW · 《AFTERGLOW》", href: "/works/w1", external: false },
    featuredWorkId: "w1",
    heroVideoUrl: null,
    heroPosterUrl: "/events/ep01-poster.webp",
  });

  const malformed: HomeEventConfig = {
    id: "bad",
    railLabel: "",
    accent: "red; background:url(x)",
    accentForeground: "not-hex",
    coBrand: { type: "text", kicker: "  ", title: "   " },
    cta: { label: "Bad", href: "javascript:void(0)" },
  };
  const safe = resolveActiveHomeEvent(malformed);
  assert.equal(safe?.accent, "#ffffff");
  assert.equal(safe?.accentForeground, "#0a0a0a");
  assert.equal(safe?.railLabel, "FEATURED");
  assert.equal(safe?.coBrand, null);
  assert.equal(safe?.cta, null);

  const badImg = resolveActiveHomeEvent({
    ...valid,
    coBrand: { type: "image", src: " ", alt: "x", width: 0, height: 50 },
  });
  assert.equal(badImg?.coBrand, null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/home-event.test.ts`
Expected: FAIL with module-not-found for `../lib/home-event`.

- [ ] **Step 3: Implement `lib/home-event.ts`**

Validate hex colors with `/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/`, validate `cta.href` allowing single-slash relative paths (`startsWith("/") && !startsWith("//")`) or `new URL(trimmed).protocol === "https:"`, validate `coBrand` (image needs non-empty `src` starting with `/` or `https://` and positive finite `width`/`height`; text needs non-empty trimmed `title`), and export `ACTIVE_HOME_EVENT: HomeEventConfig | null = null`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/home-event.test.ts`
Expected: PASS (3/3).

- [ ] **Step 5: Commit**

```bash
git add lib/home-event.ts tests/home-event.test.ts
git commit -m "feat: add code-driven home event slot config and validation"
```

---

### Task 2: Wire event slot into `HomeHud` and `/v2`

**Files:**
- Modify: `components/home-hud/home-hud.tsx`
- Modify: `app/v2/page.tsx`
- Test: `tests/home-hud.test.ts`

**Interfaces:**
- Consumes: `ACTIVE_HOME_EVENT`, `resolveActiveHomeEvent`, `type HomeEventConfig` from `lib/home-event.ts`
- Produces: optional `event?: HomeEventConfig | null` prop on `HomeHudProps` (default `null`)

- [ ] **Step 1: Write the failing tests in `tests/home-hud.test.ts`**

Add tests asserting:
1. When `event` is omitted or `null`, SSR markup contains neither `data-hud-event-cobrand` nor `data-hud-event-cta` nor `>NEW<`, and `WORKS` keeps `bg-white/95`.
2. When `event` has a text `coBrand`, internal `cta.href`, `featuredWorkId: "work-newest"`, `accent: "#ff4655"`, and `railLabel: "NEW DROP // EP.01"`:
   - Markup includes `--hud-accent:#ff4655`, `>NEW DROP // EP.01<`, `data-hud-event-cobrand="text"`, `FEATURED RELEASE`, `AFTERGLOW`, `data-hud-event-cta="internal"`, `href="/works/work-newest"`, `>NEW<` on `work-newest`, and demotes `WORKS` to dark glass (`bg-[#0a0a0d]/72`, no `bg-white/95`).
3. When `event` has an image `coBrand` (`type: "image"`, `src: "/events/logo.png"`, `alt: "Afterglow Logo"`, `width: 320`, `height: 96`) and external `https://` `cta.href`:
   - Markup renders `data-hud-event-cobrand="image"`, `<img` with `alt="Afterglow Logo"`, and `<a` with `target="_blank" rel="noopener noreferrer"` for `data-hud-event-cta="external"`.
4. When `event` has an unsafe `cta.href` (`"javascript:alert(1)"`) and blank `coBrand`, neither `data-hud-event-cobrand` nor `data-hud-event-cta` renders.
5. `app/v2/page.tsx` imports `ACTIVE_HOME_EVENT` and passes `event={ACTIVE_HOME_EVENT}` to `<HomeHud />`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/home-hud.test.ts`
Expected: FAIL on the new event assertions.

- [ ] **Step 3: Implement event slot rendering in `components/home-hud/home-hud.tsx` and wire `app/v2/page.tsx`**

In `components/home-hud/home-hud.tsx`:
- Resolve `activeEvent = resolveActiveHomeEvent(event)`.
- Effective backdrop media: `videoUrl = activeEvent?.heroVideoUrl ?? heroVideoUrl?.trim()`, `posterUrl = activeEvent?.heroPosterUrl ?? heroPosterUrl?.trim() || DEFAULT_HERO_POSTER_URL`.
- When `activeEvent` is non-null:
  - Attach `--hud-accent` and `--hud-accent-fg` CSS custom properties on `<main>`.
  - Add a subtle bottom-left ambient radial glow layer in the backdrop (`radial-gradient(circle at 22% 78%, color-mix(in srgb, var(--hud-accent) 18%, transparent), transparent 52%)`).
  - Tint corner brackets with `color-mix(in srgb, var(--hud-accent) 55%, transparent)` and top-rail dot with `var(--hud-accent)` + subtle glow; display `activeEvent.railLabel`.
  - Wrap `<h1>nonacola3</h1>` and optional `coBrand` inside a flex row (`flex items-center gap-3 md:gap-4 2xl:gap-5`): render a 1px gradient vertical bar + either transparent logo `<Image unoptimized={src.endsWith(".svg")} className="h-7 w-auto max-w-[38vw] object-contain sm:h-9 lg:h-11 xl:h-14 2xl:h-16 md:max-w-[240px] min-[2000px]:h-[4.5rem] min-[2000px]:max-w-[300px]" />` or text lockup (`kicker` + `title`).
  - Render `data-hud-event-cta` bar (`IntentPrefetchLink` for internal, `<a>` with `target="_blank" rel="noopener noreferrer"` for external) colored with `var(--hud-accent)` / `var(--hud-accent-fg)` directly above the `WORKS`/`REEL` grid; demote `WORKS` to dark glass when `activeEvent.cta` is rendered.
  - Pass `featuredWorkId={activeEvent.featuredWorkId}` to `LatestWorks` to show a sharp `NEW` badge on the matching thumbnail.
In `app/v2/page.tsx`:
- Import `ACTIVE_HOME_EVENT` from `@/lib/home-event` and pass `event={ACTIVE_HOME_EVENT}` to `<HomeHud />`.

- [ ] **Step 4: Run full verification suite**

Run:
- `npm test` (all tests pass, 0 failures)
- `npx next typegen`
- `npx tsc --noEmit`
- `npx eslint app components lib tests proxy.ts`
- `git diff --check`
- `$env:HTTP_PROXY='http://127.0.0.1:7897'; $env:HTTPS_PROXY='http://127.0.0.1:7897'; npx next build --webpack`

- [ ] **Step 5: Commit**

```bash
git add app/v2/page.tsx components/home-hud/home-hud.tsx tests/home-hud.test.ts
git commit -m "feat: wire code-driven release event slot into /v2 HomeHud"
```
