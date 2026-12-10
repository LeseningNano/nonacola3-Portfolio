# Admin Workbench Redesign — Design Spec

**Date:** 2026-12-10
**Status:** Draft awaiting user approval
**Scope:** Complete redesign of the `/dashboard` admin interface (`app/(admin)/dashboard/**` and `components/admin/**`) while keeping all existing `/api/*` endpoints, Prisma schema, auth checks, and public routes intact.

---

## 1. Intent & Why

The existing admin dashboard accumulated features incrementally across separate `force-dynamic` routes, producing three compounding problems:

1. **Fragmented information architecture**:
   - Work reordering lives on a separate page (`/dashboard/works/order`) instead of inline within Works.
   - Homepage Site Notice lives inside "页面媒体" (`/dashboard/settings`) even though conceptually it belongs with News & announcements.
   - Hero background video (direct MP4/WebM only, for muted full-bleed looping) and Works Showreel (supports both external embed links and direct R2 uploads) sit side-by-side without explaining their distinct roles or living near the content they affect.
2. **Inconsistent layout & broken 2K ergonomics**:
   - Four unrelated container caps (`40rem`, `48rem`, `60rem`, `75rem`) cause horizontal width jumps when switching tabs and render editors like `ShortPostEditor` (`640px`) as a narrow phone column floating in empty space on a 2560px display.
3. **Sluggish page transitions & half-integrated motion**:
   - Navigating between admin tabs triggers full cross-region SSR roundtrips to Singapore Neon PostgreSQL before the UI responds, making tab switching feel heavy despite lightweight data (< 30 KB total).

**Goal:** Rebuild `/dashboard` as a cohesive, 0ms-switching **Creative Studio Workbench** with a unified 2K-ready canvas, dual Dark/Light theme, logical 4-section information architecture, and restrained tactile spring micro-interactions inspired by Yanis Lebzar (`@dev_ya`) and Linear.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **0ms workspace switching**: Hydrate core portfolio data once on `/dashboard` entry; switch between Works, News, Home, Media, inline Reorder, and Editors purely in client memory while syncing browser URLs and history.
- **Logical 4-section IA (Scheme 1)**:
  - `作品 Works` — Works list + inline Reorder mode + collapsible Showreel manager + full-width 2-column Work editor.
  - `动态 News` — Pinned collapsible Site Notice banner manager + Short Post & Markdown Article list + inline/drawer short-post composer + full-width 2-column Article editor.
  - `首页 Home` — Hero background video & poster configuration (clearly scoped to direct MP4/WebM files) + live scaled 16:9 mini HUD preview.
  - `媒体库 Media` — R2 asset inventory with filter, sort, drag-and-drop upload, copy-URL morph, reference inspection, and inline 2-step delete confirmation.
- **Unified desktop canvas**: Single `max-w-[90rem]` (1440px) container with uniform padding across every view and editor; responsive down to mobile drawer navigation.
- **Dual Dark / Light theme**: Dark default ("Edit Suite") + one-click Light theme ("Studio Light", `@dev_ya`-inspired crisp light-gray canvas with elevated white cards), persisted in `localStorage`.
- **Zero public bundle impact**: `motion/react` remains strictly isolated to `components/admin/**`; public routes (`/`, `/works`, `/news`) ship 0 bytes of `motion`.

### Non-Goals
- No database schema migrations or breaking changes to existing `/api/*` endpoints.
- No changes to public portfolio pages (`/`, `/works`, `/news`) or NextAuth login/session logic.
- No global command palette or multi-user RBAC.

### Anti-Goals (Failure Conditions)
- Never use `AnimatePresence mode="popLayout"` inside CSS Grids or lists (causes exiting items to rip out into `position: absolute` and shove entering cards off-screen).
- Never use `layout` (full scale projection) on grid containers whose row count changes; use `layout="position"` on items for same-view reorders and crisp `mode="wait"` (120ms) for filter/view switches.
- Never interrupt admin flows with blocking `window.confirm()` dialogs for deletes or in-app navigation (keep native `beforeunload` only for browser tab close).

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **A. Unified SPA Workbench in `DashboardLayout` + URL Sync (Recommended)** | `app/(admin)/dashboard/layout.tsx` verifies admin auth and fetches Works, Posts, Hero, Showreel, and SiteNotice once in parallel, hydrating a shared `AdminWorkbenchProvider`. All tab switches, inline reorder, Showreel/Notice drawers, and Work/Article editors switch in client state with `history.pushState` / `popstate` URL sync. Existing sub-routes render thin markers and old URLs (`/dashboard/settings`, `/dashboard/works/order`) redirect cleanly. | Slightly more client state coordination (store updates after API mutations + dirty guard across in-app views), but delivers true **0ms** navigation across the entire admin regardless of DB latency. | **Selected** |
| **B. Separate Multi-Page SSR Routes with Unified Shell** | Keep each `/dashboard/*` route as an independent `force-dynamic` Server Component and rely on `router.prefetch` + shared CSS width tokens. | Simpler per-page state, but cross-region Neon RTT still introduces 300–800ms stalls on cold navigations or after mutations invalidate router cache. | Rejected |

---

## 4. Visual System & Dual Theme Tokens

Scoped under `[data-admin-theme="dark"]` (default) and `[data-admin-theme="light"]` on the admin shell root, with `:root:has([data-admin-theme="light"])` mirroring portal variables (`Dialog`, `Menu`, `Popover`). Theme preference persists in `localStorage` under `"nonacola3-admin-theme"` with no flash via initial client sync.

### Dark Theme ("Edit Suite")
- `--admin-canvas: #09090b` (workspace backdrop)
- `--admin-panel: #111114` (sidebar, cards, toolbars)
- `--admin-raised: #18181c` (inputs, hover fills, secondary buttons)
- `--admin-selected: #232329` (active nav/filter pills)
- `--admin-line: rgba(255, 255, 255, 0.07)` / `--admin-line-strong: rgba(255, 255, 255, 0.14)`
- `--admin-fg: #f4f4f5` / `--admin-fg-2: #a1a1aa` / `--admin-fg-3: #71717a`
- `--admin-accent: #ff5a1f` / `--admin-accent-fg: #ffffff` / `--admin-accent-text: #ff8a5c`
- `--admin-success: #34d399` / `--admin-danger: #f43f5e`

### Light Theme ("Studio Light")
- `--admin-canvas: #f4f4f6` (soft cool studio gray)
- `--admin-panel: #ffffff` (elevated pure white cards with crisp `0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.03)` shadow)
- `--admin-raised: #f0f0f3` (subtle inset controls & hover states)
- `--admin-selected: #ffffff` (floating active segmented pill with subtle shadow & hairline border, matching `@dev_ya` video)
- `--admin-line: rgba(0, 0, 0, 0.07)` / `--admin-line-strong: rgba(0, 0, 0, 0.14)`
- `--admin-fg: #111114` / `--admin-fg-2: #52525b` / `--admin-fg-3: #8e8e93`
- `--admin-accent: #ea4c14` / `--admin-accent-fg: #ffffff` / `--admin-accent-text: #d9410c`
- `--admin-success: #059669` / `--admin-danger: #e11d48`

### Layout Grid & Typography
- **Sidebar**: Fixed `w-56` (`224px`) on `md+`, slide-over drawer on mobile (`< md`). Brand (`nonacola3` in pixel font + `STUDIO` mono tag), 4 flat top-level nav items (`作品`, `动态`, `首页`, `媒体库`) with instant `layoutId` spring pill + count badges, footer with **Theme Toggle** (Sun/Moon spring morph), **查看网站**, and **退出登录**.
- **Canvas**: Every view and editor shares `<div className="mx-auto w-full max-w-[90rem] px-5 py-6 md:px-8 md:py-7 lg:px-10">` — **zero width jumps** across tabs or editors.
- **Typography**: Clean system/Inter UI sans, `Bitcount` pixel display for section headings, `JetBrains Mono` (`tabular-nums`) for counts, dates, file sizes, and filenames.

---

## 5. Workspace Specifications

### 5.1 `作品 Works` (`/dashboard/works`, `/dashboard/works/new`, `/dashboard/works/[id]/edit`)
- **Top Header**: `WORKS · 作品` + total/featured count + `[Showreel]` expandable toggle pill (shows current mode & status dot) + `[排序模式]` toggle button + `[+ 新建作品]` primary CTA.
- **Collapsible Showreel Panel**: Expands smoothly right beneath the header (`height: 0 → auto` spring). Supports `嵌入链接` / `上传视频` segmented switch, `MediaField` for video + poster, optional duration, inline embed/video preview, and explicit `保存 Showreel` + `撤销` bar.
- **Works List & Inline Reorder Mode**:
  - Normal mode: `全部` / `精选` sliding filter + search + compact rows with 16:9 thumbnail, title, meta, featured status, date, preview link, and `...` menu (edit / toggle featured / inline 2-step delete).
  - Reorder mode (`?reorder=1` or clicking `排序模式`): smoothly reveals drag handles (`GripVertical`), zero-padded mono indices (`01`, `02`), inline `Switch` for Featured, Up/Down buttons, `layout="position"` FLIP reordering, and a floating bottom dark/light pill save bar (`排序有未保存更改 · 取消 · 保存排序`) calling `POST /api/videos/reorder`.
- **Full-Width 2-Column Work Editor** (`/dashboard/works/new` & `/dashboard/works/[id]/edit`):
  - Opens in 0ms inside the workbench with sticky full-width top bar (`← 返回作品` + title + morphing `AdminStatus` + `预览` + `保存` + `保存并返回`).
  - Left column (`lg:col-span-7`): Core info, media (`MediaField` for video & thumbnail), metadata (`role`, `tools`, `date`, `featured`), Markdown description editor.
  - Right column (`lg:col-span-5`, sticky): Live `WorkCardPreview` + live Markdown description preview tabs so 2K monitors feel purposeful and balanced.

### 5.2 `动态 News` (`/dashboard/news`, `/dashboard/news/new`, `/dashboard/news/[id]/edit`)
- **Top Header**: `NEWS · 动态与公告` + `[+ 发短动态]` + `[+ 写文章]`.
- **Pinned Site Notice Strip**: Sits right above the News toolbar. Compact 1-row card displaying live `Switch` (`启用首页公告`), preview text/link, and `编辑` chevron. Clicking `编辑` smoothly expands text input, optional link input, live banner preview, and `保存公告` / `撤销` calling `PUT /api/notice`.
- **Quick Short-Post Drawer / Inline Panel**: Clicking `+ 发短动态` or clicking an existing short post opens a clean right-side Sheet/Panel (or smooth top composer card) with body textarea, tag input, publish/draft toggle, and live homepage HUD news-row preview — eliminating the isolated `640px` phone-column page.
- **Full-Width 2-Column Markdown Article Editor**: Clicking `+ 写文章` or an existing article switches in 0ms to a balanced 2-column split (`lg:grid-cols-2`: left editor with title/tag/Markdown; right live `.article-prose` preview) with sticky full-width editor header.
- **News List**: Sliding filter (`全部` / `已发布` / `草稿`) + search + smooth rows with one-click Publish/Draft toggle, preview link, and inline 2-step delete confirmation.

### 5.3 `首页 Home` (`/dashboard/home`)
- **Top Header**: `HOME · 首页视觉` + save status + `保存首页设置` CTA.
- **2-Column Stage Layout** (`lg:grid-cols-12`):
  - Left (`lg:col-span-5`):
    - Hero background video `MediaField` (`kind="video"`, `allowEmbed={false}`) with clear inline note: *"首页背景需静音全屏无缝循环播放，仅支持媒体库 MP4 / WebM 直链（不支持 B 站 / YouTube 嵌入）。"*
    - Hero fallback poster `MediaField` (`kind="image"`, optional; falls back to `/hero-poster.webp`).
    - Explicit revert & save controls calling `PUT /api/hero`.
  - Right (`lg:col-span-7`, sticky):
    - **Live 16:9 Mini HUD Stage Preview** rendering the selected looping Hero video (or poster) under the actual `nonacola3` bottom-left title + `WORKS / REEL` + right-side glass HUD chrome silhouette, updating live as you swap media so you immediately see contrast and framing before saving.

### 5.4 `媒体库 Media` (`/dashboard/media`)
- **Top Header**: `MEDIA · 媒体库` + animated file count & total MB + `[上传 ▾]` (Image / Video).
- **Drag-and-Drop Zone**: Dragging image/video files onto the Media workspace activates a crisp dashed accent overlay and uploads directly to R2 via existing `/api/blob-token` + XHR PUT, showing a floating progress pill (`上传中 58%`) and seamlessly inserting the new card into the shared store.
- **Toolbar**: Sliding filter (`全部` / `图片` / `视频` / `未使用`) + search + sort menu (`最新上传` / `最早上传` / `体积从大到小` / `体积从小到大` / `名称 A–Z` / `使用中优先`) + refresh icon button.
- **Grid**: `grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]` inside `max-w-[90rem]` (5 crisp columns on 2K, 4 on 1440px, 2–3 on laptop, 1–2 on mobile).
  - Filter switches: clean `AnimatePresence mode="wait"` (120ms fade + 4px lift).
  - Sort reorders: `layout="position"` spring glide (translate only).
  - Card actions: **Copy URL** button with `@dev_ya`-style `Copy` → `✓ 已复制` icon/label morph; **Reference badges** for used files; **Inline 2-step delete** (`AdminConfirmDeleteButton`) for unused files, preserving 409 fresh-reference conflict handling.
  - Shared client store keeps inventory warm across all tab switches and refreshes automatically when files are uploaded inside any `MediaPickerDialog`.

---

## 6. Routing, URL Compatibility & Unsaved Guards

- **Canonical routes**:
  - `/dashboard` → redirects to `/dashboard/works`
  - `/dashboard/works`, `/dashboard/works/new`, `/dashboard/works/[id]/edit`
  - `/dashboard/news`, `/dashboard/news/new`, `/dashboard/news/[id]/edit`
  - `/dashboard/home`
  - `/dashboard/media`
- **Legacy redirects** (zero broken bookmarks):
  - `/dashboard/settings` → redirects to `/dashboard/home`
  - `/dashboard/works/order` → redirects to `/dashboard/works?reorder=1`
  - `/videos/new` & `/videos/[id]/edit` → keep existing redirects to `/dashboard/works/...`
- **Unsaved changes guard**:
  - Central dirty-state check in `AdminWorkbenchProvider`: attempting to switch tabs, close an editor, or hit browser Back while dirty opens a sleek in-app `Dialog` (`放弃未保存更改？` with `继续编辑` / `放弃更改`) instead of blocking `window.confirm()`.
  - Browser tab close / external reload retains standard `beforeunload` warning.

---

## 7. Motion & Interaction Rules

- Global `<MotionConfig reducedMotion="user">` wraps the workbench.
- **Spring tokens**:
  - Navigation / filter pill / theme icon / inline toggle: `stiffness: 520, damping: 38, mass: 0.72`
  - Same-view FLIP reorder (`layout="position"`): `stiffness: 440, damping: 36, mass: 0.8`
  - View / filter / drawer transitions: `120–200ms`, `cubic-bezier(0.22, 1, 0.36, 1)`
- **Tactile feedback**: All buttons and interactive cards use `active:scale-[0.97]` micro-detent; popovers/menus/dialogs use origin-aware scale + `blur(4px) → 0` settle.
- **Zero `popLayout`** on grids/lists.

---

## 8. Verification Plan

- Preserve and update existing unit/SSR tests (`tests/admin-ui.test.ts`, `tests/admin-works.test.ts`, `tests/admin-news.test.ts`, `tests/admin-media.test.ts`, `tests/admin-settings.test.ts`, `tests/admin-motion.test.ts`).
- Add unit tests for the shared workbench store/router state reducer, dual-theme token application, inline reorder state, and zero-`motion` leak on public `/` build chunks.
- Verify `npm test`, `npx tsc --noEmit`, `npx eslint app components lib tests proxy.ts`, `git diff --check`, and `npx next build --webpack`.
