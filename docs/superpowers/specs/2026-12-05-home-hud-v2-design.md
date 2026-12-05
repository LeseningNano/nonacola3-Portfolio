# 首页重置（`/v2` 锁定一屏游戏 HUD 门户）设计稿

- 日期：2026-12-05
- 范围：先在临时预览路由 `/v2`（`noindex`）构建全新锁定一屏首页，保留旧首页 `/` 不动供真机对照；用户验收满意后再一键切换 `/` 并同步清理子页顶部导航。

## 意图与背景
当前首页采用长页向下滚动结构（Hero → 作品网格 → News 时间轴 → About），且顶部导航栏充当“首页内部锚点跳转”，与已经独立成页的 `/works`、`/news` 在信息架构上重叠混乱。
本轮先把首页重置为受 **Valorant 大厅界面**启发、沿用站点黑白极简基因的**锁定一屏（100vh）游戏 HUD 门户**：让循环背景视频成为画面绝对主角，所有核心入口、最新动态与个人档案收束在右下角战术控制台，做到一屏直达、零多余滚动。

## 目标 / 非目标 / 反目标
- **目标**：
  - 桌面端锁定单屏（`h-screen overflow-hidden`，无垂直滚动条），背景全幅循环播放既有 Hero 视频（含封面图、微模糊暗化、半调网点与省流量降级）。
  - 左下角保留干净的大号 `nonacola3`（`Montserrat`），左侧与画面中央大面积通透留给视频。
  - 右下角构建 **方案 B 紧凑聚合 HUD 堆栈**（半透明暗色玻璃 + 1px 细线直角几何）：
    1. **顶排主入口**：高对比白色主按钮 `WORKS`（带实际已发布作品总数如 `07 ↗`，跳转 `/works`）+ 暗色玻璃次按钮 `REEL ▶`（当配置了 Showreel 时打开既有 `ShowreelModal` 秒播）。
    2. **中段 `NEWS FEED` 卡片**：展示最新 2 条已发布动态（`Bitcount` 日期 `MM.DD` + 标题或短动态摘要；文章可点进 `/news/[id]`，右上角 `ALL ↗` 进 `/news`）。
    3. **底条可展开 `INFO` 档案栏**：平时收拢为单行按钮条（小头像 + `INFO` + 简短提示 + `+`），点击向上顺滑展开完整个人卡片（大头像、`nonacola3`、`a.k.a. ナノナ`、`自我迭代中`、可一键复制的联系邮箱 `lsnano@vip.qq.com` 含 `mailto:`、以及 Bilibili / YouTube / X / 小红书四个外链）。
  - 顶边仅保留极轻的 HUD 状态微标与四角准星细线（隐藏旧版顶部 `Navbar`），不影响后台可配置的 `ServerNotice` 公告横幅。
  - 移动端自适应不裁切：保持全屏视频底图与底部可读渐暗，垂直排布 `nonacola3` 与右下 HUD 堆栈，`INFO` 卡片展开不溢出视口。
- **非目标**：
  - 本轮**不改动旧首页 `/`**、不改动 `/works` / `/news` / 后台 Dashboard / 数据库 Schema。
  - 本轮**不改造旧首页的 `Navbar` 锚点逻辑**（仅在 `/v2` 隐藏 `Navbar`；等后续正式把 `/v2` 切为 `/` 时，再同步把子页 `Navbar` 改为纯粹的跨页导航 `WORKS → /works`、`NEWS → /news`，去掉 `#about` 锚点）。
- **反目标**：
  - 禁止引入花哨霓虹色或廉价电竞红蓝渐变，严格维持全站黑底（`#0a0a0a`）+ 纯白/中性灰高对比克制质感。
  - 禁止把完整长文章正文或作品 `description` 序列化进 `/v2` 客户端负载（沿用服务端精简字段）。
  - 禁止破坏 `prefers-reduced-motion` 无障碍支持或键盘可操作性（`INFO` 展开需支持 `Enter/Space`、`Esc` 与点击外部关闭）。

## 约束
- 路由 `/v2`（`app/v2/page.tsx`）保持 `export const dynamic = "force-static"; export const revalidate = 300;`，并设置 `robots: { index: false, follow: false }` 避免搜索引擎收录预览页。
- 数据全部复用 `lib/data.ts`（`getHero`、`getVideos` 仅取总数、`getPublishedPosts` 仅取前 2 条、`getShowreel`、`getSiteNotice`）及 `lib/config.ts`（`siteConfig`、`socialLinks`）。
- 视觉字体沿用既有加载好的字体变量：`Montserrat`（`nonacola3` 大标题）、`Bitcount Grid Single`（`WORKS` / `REEL` / 日期）、`JetBrains Mono`（HUD 微标 / 邮箱 / 计数）、`Inter + Noto Sans SC`（中文动态与简介）。
- `components/navbar.tsx` 在 `/v2` 路由返回 `null`（与 `isAdminPath` 同级，或通过 `lib/portfolio-navigation.ts` 的显式辅助函数控制）。
- `PageTransition`（`components/progress-bar.tsx`）保持从 `/v2` 跳转到 `/works`、`/news`、`/news/[id]` 时的黑场过渡正常。

## 方案对比（Approaches）
1. **方案 A（未选）：经典瓦洛兰特分置（左垂直主菜单 + 左下 ID + 右下 NEWS/INFO）**
   - 取舍：大厅仪式感强，但左侧多了三行竖排文字，画面通透度不如方案 B。
2. **方案 B（已选）：左下纯 `nonacola3` + 右下全聚合 HUD 堆栈**
   - 取舍：左半边和画面正中完全留给背景视频，最符合“左下 ID 不变 + 右下集中功能区”的直觉，视觉聚焦且不杂乱。
3. **方案 C（未选）：底部低矮横向功能带**
   - 取舍：纵向占位最少，但 News 一次仅能显示 1 条，扩展性较弱。

## 具体设计

### 视觉与色彩 Token（沿用全站黑白体系）
- 画布底色：`#080809` / `#0a0a0a`
- HUD 玻璃面板：`rgba(10, 10, 13, 0.72)` + `backdrop-blur-md` + `1px solid rgba(255, 255, 255, 0.14)`（悬停亮至 `0.45–0.75`）
- 主操作块（`WORKS`）：`rgba(255, 255, 255, 0.94)` 底色 + `#0a0a0a` 文字，悬停纯白微动箭头
- 辅助文字：`#ffffff`（主）、`#d4d4d4`（次正文）、`#a3a3a3`（元信息）、`rgba(255,255,255,0.45)`（HUD 坐标/标签）
- 边角：全直角 `0px`（与全站直角编辑风统一），视口四角点缀 `1px` 细折角准星线。

### 桌面端布局（1440×900 锁定 `h-screen overflow-hidden`）
```text
┌                                                            ┐
  ■ LIVE REEL                                 NONACOLA3.COM
                                                (视频留白区)

                                          ┌──────────┬──────┐
                                          │ WORKS 07↗│ REEL▶│
                                          ├──────────┴──────┤
                                          │ NEWS FEED  ALL↗ │
                                          │ 11.05 上班了…    │
                                          │ 10.07 网站改进→  │
                                          ├─────────────────┤
  nonacola3                               │ [av] INFO     + │
└                                         └─────────────────┘┘
```
- **顶边 HUD 微轨**（`top-6 inset-x-8 md:inset-x-12`）：左侧状态小方点 + `LIVE REEL`（当有视频时，否则 `PORTFOLIO`），右侧 `NONACOLA3.COM · <year>`；不阻挡点击（`pointer-events-none`）。
- **左下角**：大号 `nonacola3`（`Montserrat`，`text-5xl md:text-7xl xl:text-8xl`），紧贴左下安全距（`bottom-10 left-8 md:bottom-12 md:left-12`）。
- **右下角 HUD 堆栈**（`bottom-10 right-8 md:bottom-12 md:right-12`，宽约 `340px–380px`，模块间距 `10px`）：
  1. **主操作行**（2 列网格，无 Showreel 时 `WORKS` 占满整行）：
     - `WORKS`：`<Link href="/works">`，左侧 `Bitcount` `WORKS`（带 `translate-y-[0.09em]` 基线微调），右侧等宽作品总数零填充（如 `07`）+ `↗`。
     - `REEL`：`<button type="button">`，点击直接弹出既有 `ShowreelModal`（传入 SSR 预取的 `showreel` 秒开）。
  2. **`NEWS FEED` 面板**：
     - 标题行：`NEWS FEED`（`JetBrains Mono` 小标）+ `<Link href="/news">ALL ↗</Link>`。
     - 条目区：最多展示最新 2 条（复用 `buildNewsTimeline(posts, 2)`），每条单行截断；文章项为 `<Link href="/news/${id}">` 带轻微右移箭标，短动态为静态行；无动态时显示极简占位文案。
  3. **可展开 `INFO` 档案栏**（独立客户端组件，如 `HomeHudInfo`）：
     - 收起态：单行按钮（`aria-expanded`、`aria-controls`），左起 24×24 方形头像（`/avatar.webp`）+ `INFO` + 次级提示 `PROFILE · CONTACT`，右侧 `+`（展开时旋转 45° 为 `×`）。
     - 展开态：桌面端在按钮正上方（`bottom-[calc(100%+8px)]`）以 220ms `--ease-menu` 向上淡入滑出（不挤动下面按钮，也不导致页面滚动）；内容包括：
       - 48×48 头像 + `nonacola3` + `a.k.a. ナノナ` + `自我迭代中`；
       - 邮箱行：左侧 `mailto:lsnano@vip.qq.com` 链接，右侧「复制」按钮（复制后 2 秒内显示 `COPIED`）；
       - 社交外链行：4 格细框按钮（`Bilibili`、`YouTube`、`X`、`小红书`，`target="_blank" rel="noopener noreferrer"`）。
     - 交互收口：支持 `Escape` 键关闭、点击卡片外部关闭、再次点击底部 `INFO` 条关闭。

### 移动端布局（`< 768px`，如 390×844）
- 容器使用 `min-h-[100dvh]` 配合固定背景视频（`fixed inset-0`），确保小屏展开 `INFO` 时不会裁切或卡死。
- 底部纵向排列：`nonacola3` 在上，HUD 堆栈紧跟其下占满宽度；`INFO` 展开时在按钮上方原地展开（Grid `0fr → 1fr` 动画），保证小屏完全可见且触控区 ≥ 44px。

### 后续切换路线（本轮不实施，先写明约定）
- 用户验收 `/v2` 满意后，只需：
  1. 将 `app/page.tsx` 切换为新 HUD 首页组件并删除 `app/v2/page.tsx`；
  2. 清理子页 `Navbar`：在 `/` 隐藏 `Navbar`，子页导航项改为直接跳页的 `WORKS`（`/works`）与 `NEWS`（`/news`），移除旧首页板块锚点跳转与不再使用的旧首页板块组件。

## 留给实现者决定的细节
- 组件拆分方式（建议：`components/home-hud/home-hud.tsx` 组装背景视频、HUD 顶轨与布局，`components/home-hud/hud-info-drawer.tsx` 处理 `INFO` 展开与邮箱复制，`lib/home-hud.ts` 放纯数据格式化函数便于 `node:test` 单测）。
- 背景视频逻辑尽量与现有 `HeroVideo` 的省流量检测、`preload="metadata"` 和渐显保持一致（不强制首访 3 秒全屏 LoadingScreen 阻塞 `/v2` 预览，待切为 `/` 时按用户决定是否沿用开幕加载页）。
- `ServerNotice` 在 `/v2` 上如开启公告，可放在顶轨下方或暂不阻塞预览（若复用 `ServerNotice` 注意其依赖 `portfolio-intro-done` 事件，`/v2` 挂载即可直接展示或按需接入）。
