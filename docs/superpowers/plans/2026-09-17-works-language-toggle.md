# Works Language Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an English/Simplified Chinese toggle to the `/works` index while keeping database-authored project content unchanged.

**Architecture:** Keep `/works` statically rendered and English-first. Add a small typed copy dictionary plus a client-side context that restores a validated locale from `localStorage`; existing Works components consume the context only for fixed interface copy. Do not add an i18n package, URL routing, cookies, or database fields.

**Tech Stack:** Next.js 16.2.9 App Router, React 19, TypeScript, Tailwind CSS 4, Node test runner with `tsx`.

**Spec:** `docs/superpowers/specs/2026-09-17-works-language-toggle-design.md`

## Global Constraints

- Read the relevant Next.js 16 guides in `node_modules/next/dist/docs/` before editing framework code.
- Do not use GPT-6 Astra. Any subagent must be at most `gpt-5.6-sol` with `reasoning_effort: medium`.
- Only translate fixed `/works` index-page copy; do not translate database-authored content.
- Do not modify `/works/[id]`, database schema, admin UI, APIs, cache settings, EdgeOne configuration, Hero, or production data.
- Preserve the current layout, visual style, responsive breakpoints, title entrance animation, smooth scrolling, navigation, and prefetch behavior.
- Keep `app/works/page.tsx` server-rendered with `dynamic = "force-static"` and `revalidate = 300`.
- Do not add an i18n dependency.
- Do not push without explicit user authorization.

---

## File Map

- Create `lib/works-copy.ts`: typed locale values, storage key, validated locale parser, complete EN/ZH copy dictionaries, and headline tokens.
- Create `components/works-index/works-language-provider.tsx`: client context, persistence, scoped `lang` attribute, and hook.
- Create `components/works-index/works-language-toggle.tsx`: accessible `EN / 中文` control.
- Modify `components/works-index/works-intro.tsx`: render localized fixed intro copy without replaying animation on toggle.
- Modify `components/works-index/showreel-feature.tsx`: localize fixed visible and accessible Showreel copy.
- Modify `components/works-index/selected-work-card.tsx`: localize labels, CTA, and accessible link label only.
- Modify `components/works-index/work-archive.tsx`: no copy changes are required unless a localized accessible label is added; database values remain untouched.
- Create `components/works-index/works-page-copy.tsx`: localized Selected, All Works, empty state, and Contact sections while accepting server-produced work data.
- Modify `app/works/page.tsx`: wrap the index in the provider, place the toggle, and delegate fixed section copy without changing data fetching.
- Modify `tests/works-index.test.ts`: cover dictionary completeness, locale validation, English defaults, fixed-copy rendering, and unchanged database values.

### Task 1: Add the typed copy contract

**Files:**
- Create: `lib/works-copy.ts`
- Modify: `tests/works-index.test.ts`

**Interfaces:**
- Produces: `type WorksLocale = "en" | "zh-CN"`
- Produces: `type WorksCopy = typeof WORKS_COPY.en`
- Produces: `const DEFAULT_WORKS_LOCALE: WorksLocale`
- Produces: `const WORKS_LOCALE_STORAGE_KEY = "portfolio-works-locale"`
- Produces: `function isWorksLocale(value: unknown): value is WorksLocale`
- Produces: `function getWorksCopy(locale: WorksLocale): WorksCopy`
- Produces: `WORKS_COPY`, containing every key and exact string from the spec.

- [ ] **Step 1: Add failing locale contract tests**

Append tests that import the new exports and assert the default, whitelist, exact representative copy, matching dictionary key shapes, and explicit headline reconstruction:

```ts
import {
  DEFAULT_WORKS_LOCALE,
  WORKS_COPY,
  getWorksCopy,
  isWorksLocale,
} from "../lib/works-copy";

test("works locale defaults to English and rejects untrusted stored values", () => {
  assert.equal(DEFAULT_WORKS_LOCALE, "en");
  assert.equal(isWorksLocale("en"), true);
  assert.equal(isWorksLocale("zh-CN"), true);
  assert.equal(isWorksLocale("zh"), false);
  assert.equal(isWorksLocale("<script>"), false);
  assert.equal(isWorksLocale(null), false);
});

test("works dictionaries expose the same complete fixed-copy contract", () => {
  assert.deepEqual(Object.keys(WORKS_COPY.en), Object.keys(WORKS_COPY["zh-CN"]));
  assert.equal(getWorksCopy("en").selected.heading, "Selected Works");
  assert.equal(getWorksCopy("zh-CN").selected.heading, "精选作品");
  assert.equal(getWorksCopy("zh-CN").contact.heading, "期待与你合作。");
});

test("works localized headlines reconstruct the approved sentences", () => {
  assert.equal(
    WORKS_COPY.en.intro.headlineTokens.map(({ text }) => text).join(" "),
    "Motion Designer creating PV, game promotional visuals and cinematic motion graphics."
  );
  assert.equal(
    WORKS_COPY["zh-CN"].intro.headlineTokens.map(({ text }) => text).join(""),
    "动效设计师，专注于 PV、游戏宣传视觉与电影感动态图形。"
  );
});
```

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `npx tsx --test tests/works-index.test.ts`

Expected: FAIL because `../lib/works-copy` does not exist.

- [ ] **Step 3: Implement the typed dictionary**

Create `lib/works-copy.ts`. Keep the dictionary nested by component responsibility. Use explicit token arrays so the existing per-token headline animation works for both languages. At minimum the shape must be:

```ts
export type WorksLocale = "en" | "zh-CN";
export const DEFAULT_WORKS_LOCALE: WorksLocale = "en";
export const WORKS_LOCALE_STORAGE_KEY = "portfolio-works-locale";

type HeadlineToken = { text: string; highlighted: boolean };

export const WORKS_COPY = {
  en: {
    language: { english: "EN", chinese: "中文", label: "Language" },
    intro: {
      eyebrow: "MOTION DESIGNER · CHINA",
      headlineTokens: [
        { text: "Motion", highlighted: true },
        { text: "Designer", highlighted: true },
        { text: "creating", highlighted: false },
        { text: "PV,", highlighted: true },
        { text: "game", highlighted: true },
        { text: "promotional", highlighted: true },
        { text: "visuals", highlighted: true },
        { text: "and", highlighted: false },
        { text: "cinematic", highlighted: true },
        { text: "motion", highlighted: true },
        { text: "graphics.", highlighted: true },
      ] satisfies HeadlineToken[],
      availability: "Available for motion design, compositing and promotional visual work.",
      focusLabel: "Focus",
      toolsLabel: "Tools",
    },
    showreel: {
      label: "SHOWREEL 2026",
      title: "Motion Design / PV / Compositing / 3D",
      description: "A collection of motion design, PV and visual experiments.",
      frameTitle: "Showreel 2026",
      playLabel: "Play Showreel 2026",
    },
    selected: {
      heading: "Selected Works",
      description: "A selection of projects that represent my motion design workflow.",
      roleLabel: "Role",
      toolsLabel: "Tools",
      viewCaseStudy: "View Case Study",
      linkLabel: (title: string) => `View case study: ${title}`,
    },
    archive: { heading: "All Works", empty: "Work is currently being updated." },
    contact: { eyebrow: "AVAILABLE FOR OPPORTUNITIES", heading: "Let's work together." },
  },
  "zh-CN": {
    language: { english: "EN", chinese: "中文", label: "语言" },
    intro: {
      eyebrow: "动效设计师 · 中国",
      headlineTokens: [
        { text: "动效设计师，", highlighted: true },
        { text: "专注于", highlighted: false },
        { text: " PV、", highlighted: true },
        { text: "游戏宣传视觉", highlighted: true },
        { text: "与", highlighted: false },
        { text: "电影感动态图形。", highlighted: true },
      ] satisfies HeadlineToken[],
      availability: "可承接动效设计、合成与宣传视觉相关工作。",
      focusLabel: "方向",
      toolsLabel: "工具",
    },
    showreel: {
      label: "作品集锦 2026",
      title: "动效设计 / PV / 合成 / 3D",
      description: "动效设计、PV 与视觉实验作品合集。",
      frameTitle: "2026 作品集锦",
      playLabel: "播放 2026 作品集锦",
    },
    selected: {
      heading: "精选作品",
      description: "展示个人动效设计流程与能力的代表项目。",
      roleLabel: "职责",
      toolsLabel: "工具",
      viewCaseStudy: "查看项目详情",
      linkLabel: (title: string) => `查看项目详情：${title}`,
    },
    archive: { heading: "全部作品", empty: "作品正在更新中。" },
    contact: { eyebrow: "可接受工作机会", heading: "期待与你合作。" },
  },
} as const;

export type WorksCopy = (typeof WORKS_COPY)[WorksLocale];

export function isWorksLocale(value: unknown): value is WorksLocale {
  return value === "en" || value === "zh-CN";
}

export function getWorksCopy(locale: WorksLocale): WorksCopy {
  return WORKS_COPY[locale];
}
```

If `as const` makes the two locale branches incompatible because of literal function signatures, define a named `WorksCopy` interface first and type the dictionary as `Record<WorksLocale, WorksCopy>`.

- [ ] **Step 4: Run the focused test**

Run: `npx tsx --test tests/works-index.test.ts`

Expected: PASS.

- [ ] **Step 5: Review the diff before continuing**

Confirm the dictionary contains no project title, category, summary, role value, or tools value. Confirm English text is byte-for-byte equivalent to the current UI.

### Task 2: Add locale state and the accessible toggle

**Files:**
- Create: `components/works-index/works-language-provider.tsx`
- Create: `components/works-index/works-language-toggle.tsx`
- Modify: `tests/works-index.test.ts`

**Interfaces:**
- Consumes: `WorksLocale`, `WorksCopy`, `DEFAULT_WORKS_LOCALE`, `WORKS_LOCALE_STORAGE_KEY`, `getWorksCopy`, `isWorksLocale` from `lib/works-copy.ts`.
- Produces: `WorksLanguageProvider({ children }: { children: ReactNode })`.
- Produces: `useWorksLanguage(): { locale: WorksLocale; copy: WorksCopy; setLocale(locale: WorksLocale): void; ready: boolean }`.
- Produces: `WorksLanguageToggle()`.

- [ ] **Step 1: Add a failing source-level contract test for the client boundary**

Because the repository's test environment has no DOM implementation, test the pure dictionary in Task 1 and add a small source contract for the browser-only behavior:

```ts
import { readFileSync } from "node:fs";

test("works language provider persists only the scoped locale", () => {
  const source = readFileSync(
    new URL("../components/works-index/works-language-provider.tsx", import.meta.url),
    "utf8"
  );
  assert.match(source, /localStorage\.getItem\(WORKS_LOCALE_STORAGE_KEY\)/);
  assert.match(source, /isWorksLocale/);
  assert.match(source, /localStorage\.setItem\(WORKS_LOCALE_STORAGE_KEY/);
  assert.doesNotMatch(source, /document\.documentElement\.lang/);
});
```

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `npx tsx --test tests/works-index.test.ts`

Expected: FAIL because the provider file does not exist.

- [ ] **Step 3: Implement the provider**

The provider must:

1. Start with `DEFAULT_WORKS_LOCALE`, keeping server and first client render identical.
2. In one mount effect, read `localStorage`, validate with `isWorksLocale`, update locale when valid, and set `ready` even if storage access throws.
3. Persist only validated values from `setLocale`; storage failures must not prevent the visible switch.
4. Wrap children in a scoped element with `lang={locale}`; do not mutate `<html>`.
5. Memoize the context value so consumers do not receive a new object on unrelated renders.
6. Expose an English default context so isolated server-render tests of existing components remain valid.

Use this public context value shape exactly:

```ts
interface WorksLanguageContextValue {
  locale: WorksLocale;
  copy: WorksCopy;
  setLocale: (locale: WorksLocale) => void;
  ready: boolean;
}
```

- [ ] **Step 4: Implement the toggle**

Render two real `button` elements inside a group:

```tsx
<div role="group" aria-label={copy.language.label} className="..."></div>
```

Each button must set its explicit locale and expose `aria-pressed={locale === option}`. Use the existing neutral gray/white palette, a thin divider, and existing focus-visible ring conventions. Do not add an icon, dropdown, animation, or dependency. Give both buttons `type="button"`.

- [ ] **Step 5: Run the focused test and TypeScript**

Run: `npx tsx --test tests/works-index.test.ts`

Run: `npx tsc --noEmit`

Expected: both PASS.

- [ ] **Step 6: Review the diff before continuing**

Confirm the provider cannot affect pages outside `/works`, storage errors are caught, buttons are keyboard-native, and no layout or navigation behavior changed.

### Task 3: Localize existing Works components without translating data

**Files:**
- Modify: `components/works-index/works-intro.tsx`
- Modify: `components/works-index/showreel-feature.tsx`
- Modify: `components/works-index/selected-work-card.tsx`
- Modify: `components/works-index/work-archive.tsx` only if required for a fixed accessible label
- Create: `components/works-index/works-page-copy.tsx`
- Modify: `tests/works-index.test.ts`

**Interfaces:**
- Consumes: `useWorksLanguage()` from Task 2.
- Produces: `WorksPageCopy` that receives the already computed `selected`, `groups`, and contact email as props and renders the localized page sections.
- Preserves: `SelectedWorkCard({ work, index })`, `ShowreelFeature({ showreelUrl, videoType })`, and `WorkArchive({ groups })` external prop contracts.

- [ ] **Step 1: Add failing rendering tests that protect authored content**

Add tests showing that English remains the context-free default and database values are still rendered verbatim:

```ts
test("selected work keeps authored project data while fixed labels default to English", () => {
  const authored = {
    ...work("localized-boundary", null, true),
    title: "原文标题",
    category: "自主制作",
    role: "Motion Design",
    tools: "After Effects · Blender",
    summary: "作者填写的摘要",
  };
  const markup = renderToStaticMarkup(
    createElement(SelectedWorkCard, { work: authored, index: 0 })
  );
  assert.match(markup, /原文标题/);
  assert.match(markup, /自主制作/);
  assert.match(markup, /作者填写的摘要/);
  assert.match(markup, /View Case Study/);
});
```

If a provider-wrapped Chinese render is practical with `renderToStaticMarkup`, add an `initialLocale` test-only/public prop to `WorksLanguageProvider`, defaulting to `en`, and assert the Chinese fixed label appears while the authored strings remain unchanged. Do not add DOM test dependencies solely for this feature.

- [ ] **Step 2: Run the focused test before edits**

Run: `npx tsx --test tests/works-index.test.ts`

Expected: existing English assertion may pass; any provider-wrapped Chinese assertion must FAIL until localization is connected.

- [ ] **Step 3: Localize `WorksIntro`**

Replace `getWorksHeadlineTokens()` and fixed strings with `copy.intro`. Preserve:

- `INTRO_TOTAL_MS` and both existing effects.
- Existing `styles.word`, `styles.supporting`, `--word-index`, highlight colors, typography, layout, and event dispatch.
- An accessible full headline via `aria-label`.

When joining tokens, English uses spaces; Chinese uses no inserted spaces. Render spacing explicitly based on locale so Chinese punctuation is not separated. Changing locale must not reset `entered` and must not redispatch the intro-complete event.

- [ ] **Step 4: Localize `ShowreelFeature`**

Read `copy.showreel` and replace only fixed strings: iframe `title`, play button `aria-label`, label, heading, and description. Keep URL handling, lazy activation, video behavior, poster image, duration, and styles unchanged.

- [ ] **Step 5: Localize `SelectedWorkCard`**

Read `copy.selected` and replace only:

- Link `aria-label` using `copy.selected.linkLabel(work.title)`.
- `Role` and `Tools` label text.
- `View Case Study` CTA.

Do not transform `work.title`, `work.category`, `work.role`, `work.tools`, or `work.summary`. Preserve link prefetch, thumbnails, transition data attributes, DOM order, hover behavior, and layout.

- [ ] **Step 6: Add `WorksPageCopy`**

Move only the localized Selected Works, All Works/empty state, and Contact presentation into a client component. Its props should be serializable data already created by the server page:

```ts
interface WorksPageCopyProps {
  selected: VideoRow[];
  groups: WorkYearGroup[];
  email: string;
}
```

Use the exact current markup and class names. Read `copy.selected`, `copy.archive`, and `copy.contact`; continue rendering `SelectedWorkCard` and `WorkArchive`. Do not fetch data inside this component.

- [ ] **Step 7: Run focused tests and TypeScript**

Run: `npx tsx --test tests/works-index.test.ts`

Run: `npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 8: Review the diff before continuing**

Search for every fixed English string from the spec. Each must now come from the dictionary. Verify all `work.*` content remains direct and untranslated. Ensure no existing class name, animation duration, URL, event, or data-fetching call changed.

### Task 4: Integrate the provider and toggle into `/works`

**Files:**
- Modify: `app/works/page.tsx`
- Modify: `tests/works-index.test.ts`

**Interfaces:**
- Consumes: `WorksLanguageProvider`, `WorksLanguageToggle`, `WorksPageCopy`.
- Preserves: server-side `getVideos()` / `getShowreel()`, `force-static`, `revalidate = 300`, work normalization, featured selection, archive grouping, metadata, Footer, and SmoothScrollContainer.

- [ ] **Step 1: Add a failing page source contract**

Add a source-level assertion that protects static rendering and the intended integration:

```ts
test("works page keeps static data loading and scopes the language provider", () => {
  const source = readFileSync(new URL("../app/works/page.tsx", import.meta.url), "utf8");
  assert.match(source, /dynamic = "force-static"/);
  assert.match(source, /revalidate = 300/);
  assert.match(source, /<WorksLanguageProvider>/);
  assert.match(source, /<WorksLanguageToggle/);
  assert.doesNotMatch(source, /cookies\(/);
  assert.doesNotMatch(source, /searchParams/);
});
```

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `npx tsx --test tests/works-index.test.ts`

Expected: FAIL because the page has not integrated the provider or toggle.

- [ ] **Step 3: Wire the language boundary into the page**

Keep `SmoothScrollContainer` and server data work in `WorksPage`. Wrap the page's visible content in `WorksLanguageProvider`. Place `WorksLanguageToggle` at the top of the main content, aligned to the right without changing the existing intro hierarchy. Replace the three fixed-copy sections in the server page with `WorksPageCopy` and pass `selected`, `groups`, and `siteConfig.email`.

Do not pass functions, database clients, or non-serializable dates across the client boundary. The existing mapping already turns dates into ISO strings; preserve it.

The toggle should occupy its own small row before `WorksIntro`, with minimal bottom spacing. On mobile it must remain reachable without overlapping the site menu; on desktop it should align with the content edge.

- [ ] **Step 4: Run the complete automated verification**

Run: `npm test`

Run: `npx tsc --noEmit`

Run: `npm run build`

Expected: all PASS. The build must still classify `/works` consistently with the pre-change build and must not report a new dynamic API dependency.

- [ ] **Step 5: Review the final diff**

Run: `git diff --check`

Run: `git diff --stat`

Confirm only the files listed in this plan changed. Ignore and do not add existing untracked `.playwright-cli/`, `HANDOFF.md`, or `tmp/` unless the user separately asks.

### Task 5: Browser verification

**Files:**
- No code changes unless verification exposes a defect caused by this feature.

**Interfaces:**
- Verifies the completed feature; produces no new interface.

- [ ] **Step 1: Start the production server locally**

After a successful build, run `npm start` and open `/works` with browser automation or a real browser. Do not test against production before local verification.

- [ ] **Step 2: Verify English default and zero extra data work**

Clear the `portfolio-works-locale` storage key and reload `/works`. Confirm English copy is visible, project data renders unchanged, and switching does not produce a navigation request or repeat the Works data fetch.

- [ ] **Step 3: Verify Chinese switching and persistence**

Click `中文`. Confirm every fixed string listed in the spec changes, the content wrapper has `lang="zh-CN"`, and project titles/categories/summaries/role values/tools values do not change. Reload and confirm Chinese remains selected.

- [ ] **Step 4: Verify accessibility and reverse switching**

Use Tab and Enter/Space to operate both buttons. Confirm exactly one button has `aria-pressed="true"`. Click `EN`, verify English copy and `lang="en"`, reload, and confirm persistence.

- [ ] **Step 5: Verify responsive layout and animation preservation**

At representative mobile and desktop widths, check the toggle does not overlap the menu or headline, Chinese lines do not overflow, and Showreel/Selected/All/Contact spacing remains unchanged. On a fresh load, confirm the headline entrance plays once; toggling language must not replay it.

- [ ] **Step 6: Report results and stop**

Report files changed, automated command results, browser checks, and any known limitation. Do not continue into详情页 localization, database changes, full-site i18n, SEO locale routing, or automatic browser-language detection. Do not push without explicit authorization.
