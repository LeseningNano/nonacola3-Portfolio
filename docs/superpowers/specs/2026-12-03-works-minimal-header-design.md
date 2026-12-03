# `/works` 极简顶栏改版设计稿

- 日期：2026-12-03
- 范围：小型改造（仅重塑 `/works` 顶部 Intro 区域及对应开场节奏与测试）

## 意图与背景
当前 `/works` 顶部采用「全大写眉标 + 4 行灰白双色大字 + 右侧 Available / Focus / Tools 表格」的模板式排版，与刚完成精简的首页（去副标题、极简 `Bitcount` 标题）及 `/news` 风格割裂，且把真正的主角 Showreel 挤出了首屏。本轮目标是用全站统一的极简视觉语言重写 `/works` 顶部，让页面一打开就直奔作品。

## 目标 / 非目标 / 反目标
- **目标**：
  - `/works` 顶部与首页、`/news` 视觉统一：左侧 `works.` 点阵大标题（`Bitcount`），右侧底对齐 `EN | 中文` 语言切换器，下方直接接 Showreel 大画幅进入首屏。
  - `/works` 内各章节标题与首页保持一致，同步去掉 `selected.`（`Selected Works / 精选作品`）和 `archive.`（`All Works / 全部作品`）的 `SectionHeading` 副标题。
  - 缩短并收紧开场节奏：去掉 1.4s 的 4 行文字对焦等待，保留 `works.` 逐字解码 + Showreel 中线黑幕拉开这一标志性开场母题。
  - 清理不再使用的 Intro 模板文案、CSS 与辅助函数。
- **非目标**：不改动 Showreel 播放器功能、不改动 `selected.` 简介文案/`archive.` 空态/`contact`/作品卡片职责与工具的双语切换机制、不改动数据获取与 ISR 缓存（保持 `force-static` + `revalidate = 300`）。
- **反目标**：不得引入新的模板化装饰（如全大写眉标、灰白双色关键词、重复的简历式自述）；不得破坏 `prefers-reduced-motion` 无障碍支持或导致顶部导航栏卡在隐藏态。

## 约束
- 保持 `app/works/page.tsx` 为静态服务端页面（`force-static` + `revalidate = 300`）。
- `works.` 必须是语义化 `<h1>`（`SectionHeading` 扩展 `as?: "h1" | "h2"`，默认 `"h2"` 不影响其他页面）。
- 保留 `portfolio-intro-done` 事件契约，确保桌面导航栏和 `WorksLanguageToggle` 在开场动画结束（或 `prefers-reduced-motion` 下立即可见）时正确显示。

## 方案对比（Approaches）
1. **方案 1（已选）：彻底极简，与首页 / `/news` 统一**
   - 做法：砍掉整个模板头，顶部只留 `works.` 点阵 `<h1>` + 右侧 `EN | 中文`，下面紧接分割线与 Showreel。
   - 取舍：不再在最顶部罗列 Focus/Tools 简历信息（作品卡片与详情页已呈现），换取零模板感和 Showreel 直接进首屏。
2. **方案 2（未选）：单行索引头（`works.` + 右侧 2 行 Focus/Tools 纯文本）**
   - 取舍：保留顶部软件/方向标签，但视觉仍有轻微信息负担。
3. **方案 3（未选）：无顶部大标题，全幅 Showreel 直接开场**
   - 取舍：视觉最激进，但缺少与其他页面一致的 `works.` 标题锚点。

## 具体设计
```text
works.                                                   EN | 中文
──────────────────────────────────────────────────────────────────
┌────────────────────────────────────────────────────────────────┐
│                        [  SHOWREEL  ▶  ]                       │
└────────────────────────────────────────────────────────────────┘
SHOWREEL 2026                                                01:03
```

- **排版与布局**：
  - `app/works/page.tsx` 顶栏改为水平基线/底对齐行（`flex items-end justify-between gap-4`）：左侧 `<SectionHeading as="h1" title="works." />`，右侧 `[data-works-language-toggle]` 包裹 `<WorksLanguageToggle />`。
  - Showreel 紧跟其下（间距收紧为 `mt-8 md:mt-10`），保留 `ShowreelFeature` 顶部 `border-t border-white/10 pt-6 md:pt-8` 分割线。
  - `components/works-index/works-page-copy.tsx` 中 `selected.` 与 `archive.` 的 `<SectionHeading>` 均不再传 `subtitle` / `subtitleRef`（仅保留点阵大标题，与首页 `works.` / `news.` / `about.` 保持一致）。
- **动效节奏（同步收紧）**：
  - `works.` 使用 `SectionHeading` 既有逐字解码动画（6 字符总长约 700ms）。
  - `app/globals.css` 中 Showreel 开场黑幕时间从 `1400ms / 1620ms` 提前到 `350ms`（中线亮起）与 `570ms`（上下黑幕拉开 700ms，总计 `1270ms` 结束）。
  - `WorksIntro` 改为轻量开场编排容器（`INTRO_TOTAL_MS = 1270`），动画结束（或 reduced-motion 下立即）派发 `portfolio-intro-done`，导航栏与 `WorksLanguageToggle` 同步淡入；切换语言时不再重播整块开场动画。
- **代码清理**：
  - 删除 `components/works-index/works-intro.module.css`。
  - 移除 `lib/works-copy.ts` 中的 `intro` 段落和 `lib/works-index.ts` 中已无引用的 `WORKS_HEADLINE` / `HIGHLIGHTED_WORDS` / `getWorksHeadlineTokens`。
  - 更新 `tests/works-index.test.ts` 与 `tests/section-heading.test.ts` 覆盖新结构、`as="h1"`、新开场时长与清理断言。

## 留给实现者决定的细节
- `WorksIntro` 内部 DOM 结构与 `mt-8 md:mt-10` 具体响应式微调（确保 1440×900 与 390×844 下 Showreel 完整落入首屏且无溢出）。
- 测试用例拆分方式，遵循现有 `node:test` + `renderToStaticMarkup` 风格。
