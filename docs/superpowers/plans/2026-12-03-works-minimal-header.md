# `/works` Minimal Header & Subtitle Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the template-style 4-line `/works` intro header with a unified minimal `works.` Bitcount `<h1>` + right-aligned `EN | 中文` toggle promoting Showreel into the first viewport, tighten the Showreel curtain reveal timing, and remove `selected.` / `archive.` `SectionHeading` subtitles on `/works`.

**Architecture:** Extend `SectionHeading` with an optional `as?: "h1" | "h2"` prop so `/works` renders a semantic `<h1>` while sharing the exact site-wide Bitcount scramble animation. Simplify `WorksIntro` into a lightweight intro header + Showreel timing wrapper (`INTRO_TOTAL_MS = 1270`), remove the dead word-focus CSS/copy/helpers, and strip the `subtitle` prop from `/works` section headings in `WorksPageCopy`.

**Tech Stack:** Next.js 16.2 App Router, React 19, TypeScript, Tailwind CSS 4, Node built-in test runner (`tsx --test`).

**Spec:** `docs/superpowers/specs/2026-12-03-works-minimal-header-design.md`

## Global Constraints

- `app/works/page.tsx` MUST remain statically generated with `export const dynamic = "force-static"; export const revalidate = 300;` (no `cookies()` or `searchParams`).
- `works.` MUST render as a semantic `<h1>` using `Bitcount` (`SectionHeading` `as="h1"`), while all existing `<SectionHeading>` callers default to `<h2>`.
- `portfolio-intro-done` MUST still fire on `/works` (immediately under `prefers-reduced-motion: reduce`, or after `INTRO_TOTAL_MS = 1270`) so `Navbar` and `WorksLanguageToggle` never stay hidden.
- Keep `EN | 中文` toggle working for Showreel metadata, `selected.description`, `Role`/`Tools` labels, `archive.empty`, and `Contact`, with `useLocaleFade()` in-place WAAPI fade (no DOM remount on toggle).
- Do NOT run `npm run build` (executes `prisma migrate deploy`); verify with `npm test`, `npx tsc --noEmit`, and `npx eslint app components lib tests proxy.ts`.

## Review Focus

- `prefers-reduced-motion: reduce` on `/works`: `portfolio-intro-done` fires immediately on mount and Showreel curtains stay hidden (`display: none`), so Navbar, language toggle, and Showreel are immediately usable.
- Switching `EN | 中文` after intro finishes: `WorksIntro` and `ShowreelFeature` must not remount or reset video playback state, and `works.` / `selected.` / `archive.` titles remain stable without subtitles reappearing.
- Empty Showreel URL (`showreel?.showreelUrl` blank or null): `WorksIntro` still renders the `works.` + `EN | 中文` header and fires `portfolio-intro-done` without breaking layout or leaving Navbar hidden.
- Existing `SectionHeading` callers without `as` prop (`/` homepage, `/news`, tests): continue rendering `<h2>` with unchanged attributes and styling.
- Narrow mobile viewport (375px): `works.` + `EN | 中文` header row stays single-row or wraps cleanly without horizontal overflow, and `SectionHeading` `<h1>` keeps `aria-label="works."`.

---

### Task 1: Support `as?: "h1" | "h2"` in `SectionHeading`

**Files:**
- Modify: `components/section-heading.tsx:16-93`
- Test: `tests/section-heading.test.ts`

**Interfaces:**
- Consumes: existing `getScrambleDurationMs`, `getScrambleFrame`, `getSubtitleDelayMs` from `lib/scramble-text.ts`.
- Produces: `SectionHeading({ title, subtitle, id, className, subtitleRef, as = "h2" }: { title: string; subtitle?: string; id?: string; className?: string; subtitleRef?: (el: HTMLElement | null) => void; as?: "h1" | "h2" })`.

- [ ] **Step 1: Write the failing test in `tests/section-heading.test.ts`**

Add a test asserting `SectionHeading` defaults to `<h2>` and renders `<h1 ... aria-label="works.">` when `as: "h1"` is passed:

```ts
test("section heading defaults to h2 and supports rendering h1", () => {
  const defaultMarkup = renderToStaticMarkup(createElement(SectionHeading, { title: "news." }));
  assert.match(defaultMarkup, /<h2\b[^>]*aria-label="news\."/);

  const h1Markup = renderToStaticMarkup(createElement(SectionHeading, { as: "h1", title: "works." }));
  assert.match(h1Markup, /<h1\b[^>]*aria-label="works\."/);
  assert.doesNotMatch(h1Markup, /<h2\b/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/section-heading.test.ts`
Expected: FAIL (TypeScript/assertion error because `as` prop is not handled yet).

- [ ] **Step 3: Implement `as?: "h1" | "h2"` in `components/section-heading.tsx`**

Destructure `as = "h2"`, assign `const Heading = as;`, and render `<Heading id={id} aria-label={title} ...>` in place of hardcoded `<h2>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx --test tests/section-heading.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/section-heading.tsx tests/section-heading.test.ts
git commit -m "feat: allow SectionHeading to render semantic h1"
```

---

### Task 2: Replace `/works` Intro Header, Tighten Curtain Timing, Remove Subtitles & Clean Dead Code

**Files:**
- Modify: `components/works-index/works-intro.tsx`
- Delete: `components/works-index/works-intro.module.css`
- Modify: `app/works/page.tsx:65-82`
- Modify: `app/globals.css:671-682`
- Modify: `components/works-index/works-page-copy.tsx:26-62`
- Modify: `lib/works-copy.ts:10-95`
- Modify: `lib/works-index.ts:8-34`
- Test: `tests/works-index.test.ts`

**Interfaces:**
- Consumes: `SectionHeading` (`as="h1"`) from Task 1, `WorksLanguageToggle` from `components/works-index/works-language-toggle.tsx`.
- Produces:
  - `INTRO_TOTAL_MS = 1270` exported (or defined) in `components/works-index/works-intro.tsx`.
  - `WorksIntro({ headerAction, children }: { headerAction?: ReactNode; children?: ReactNode })`: renders `<header className="flex items-end justify-between gap-4">` containing `<SectionHeading as="h1" title="works." />` and `headerAction`, followed by `{children}` (no locale-keyed remount). Fires `portfolio-intro-done` immediately under `prefers-reduced-motion: reduce`, or after `INTRO_TOTAL_MS` (`1270ms`).
  - `app/globals.css`: `.reel-seam` delay `350ms` (700ms duration), `.reel-curtain-top` and `.reel-curtain-bottom` delay `570ms` (700ms duration, finishing at `1270ms`).
  - `WorksPageCopy`: `<SectionHeading id="selected-works-heading" title="selected." />` and `<SectionHeading id="all-works-heading" title="archive." />` without `subtitle` or `subtitleRef`.
  - `lib/works-copy.ts`: remove `intro` block and `HeadlineToken`; remove `selected.heading` and `archive.heading` only if nothing else references them (check repo first; if unused, remove them so dictionary stays minimal).
  - `lib/works-index.ts`: remove unused `WORKS_HEADLINE`, `HIGHLIGHTED_WORDS`, `WorksHeadlineToken`, `getWorksHeadlineTokens`.

- [ ] **Step 1: Update and add failing tests in `tests/works-index.test.ts`**

Update `tests/works-index.test.ts` to replace the removed 4-line headline/blur/subtitle assertions with assertions verifying:
1. `WorksIntro` renders semantic `<h1 ... aria-label="works.">` alongside `headerAction` (language toggle slot), contains no `MOTION DESIGNER`, `Available for`, or `works-intro.module.css` import, does not remount children on locale change (`doesNotMatch` `key={locale}`), and uses `INTRO_TOTAL_MS = 1270` with immediate `prefers-reduced-motion` dispatch of `portfolio-intro-done`.
2. `WorksIntro` renders cleanly with `children: null` (empty Showreel case) while still rendering `works.` `<h1>` and `headerAction`.
3. `app/works/page.tsx` keeps `force-static` + `revalidate = 300`, passes `<WorksLanguageToggle />` into `WorksIntro` `headerAction` inside `[data-works-language-toggle]`, and places `ShowreelFeature` with tighter top spacing (`mt-8 md:mt-10`).
4. `app/globals.css` updates `.reel-seam` to `350ms` delay and `.reel-curtain-top` / `.reel-curtain-bottom` to `570ms` delay (`570 + 700 = 1270ms`) with `prefers-reduced-motion` `display: none`.
5. `WorksPageCopy` renders `selected.` and `archive.` headings WITHOUT `Selected Works` / `精选作品` / `All Works` / `全部作品` subtitles in both `en` and `zh-CN`, while still localizing `selected.description`, `archive.empty`, and `contact` copy.
6. `WORKS_COPY.en` and `WORKS_COPY["zh-CN"]` have identical keys and no `intro` key.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx --test tests/works-index.test.ts`
Expected: FAIL on the new minimal header, timing, and subtitle-removal assertions.

- [ ] **Step 3: Implement minimal `WorksIntro`, update `app/works/page.tsx`, `app/globals.css`, `WorksPageCopy`, and clean dead code**

1. Delete `components/works-index/works-intro.module.css`.
2. Rewrite `components/works-index/works-intro.tsx` with `INTRO_TOTAL_MS = 1270`, `<header className="flex items-end justify-between gap-4">` holding `<SectionHeading as="h1" title="works." />` and `{headerAction}`, plus `{children}`. Keep the `portfolio-intro-done` effect (immediate under reduced motion, `setTimeout` `INTRO_TOTAL_MS` otherwise, with cleanup).
3. Update `app/works/page.tsx`: pass `<div data-works-language-toggle="" className="shrink-0"><WorksLanguageToggle /></div>` as `headerAction` to `<WorksIntro>`, and tighten Showreel wrapper margin to `mt-8 md:mt-10`.
4. Update `app/globals.css`: change `.reel-seam` delay to `350ms` and `.reel-curtain-top` / `.reel-curtain-bottom` delay to `570ms`, updating the comment to reference `INTRO_TOTAL_MS = 1270`.
5. Update `components/works-index/works-page-copy.tsx`: remove `subtitle` and `subtitleRef` props from both `selected.` and `archive.` `<SectionHeading>` elements.
6. Clean unused `intro` (and unused `selected.heading` / `archive.heading` after grepping the repo) from `lib/works-copy.ts`, and remove unused `WORKS_HEADLINE`, `HIGHLIGHTED_WORDS`, `WorksHeadlineToken`, `getWorksHeadlineTokens` from `lib/works-index.ts`.

- [ ] **Step 4: Run full verification suite**

Run:
- `npm test` (Expected: all tests pass, 0 failures)
- `npx tsc --noEmit` (Expected: exit 0)
- `npx eslint app components lib tests proxy.ts` (Expected: exit 0, 0 errors/warnings)
- `git diff --check` (Expected: clean)

- [ ] **Step 5: Commit**

```bash
git add app/works/page.tsx app/globals.css components/works-index/works-intro.tsx components/works-index/works-page-copy.tsx lib/works-copy.ts lib/works-index.ts tests/works-index.test.ts
git rm components/works-index/works-intro.module.css
git commit -m "ui: redesign /works with minimal header and remove section subtitles"
```
