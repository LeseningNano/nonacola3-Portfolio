# Works 中英文切换设计说明

## 目标

为 `/works` 索引页增加英文与简体中文切换，让中文访客能理解页面定位和操作文案，同时保留英文作为默认语言。

## 已确认范围

- 只翻译 `/works` 索引页的固定界面文案。
- 翻译顶部定位、简介、Focus、Tools、Showreel、Selected Works、All Works、Role、View Case Study、空状态和 Contact 文案。
- 翻译播放器的按钮辅助文案、iframe title 以及作品入口的 aria-label。
- 作品标题、作品分类、摘要、Role 值、Tools 值及其他数据库内容保持原文。
- 不修改 `/works/[id]` 详情页。
- 不修改数据库 schema、后台管理、API、缓存、EdgeOne 配置或作品数据。

## 交互设计

- 在 `/works` 顶部内容区右上方放置紧凑的 `EN / 中文` 切换器。
- 默认语言为英文。
- 切换即时生效，不刷新页面、不改变 URL、不重新请求作品数据。
- 用 `localStorage` 记住用户选择；存储值必须经过白名单校验，非法或缺失值回退到英文。
- 切换器必须可通过键盘操作，并通过 `aria-pressed` 表明当前语言。
- `/works` 内容区域的 `lang` 属性随语言变为 `en` 或 `zh-CN`，不得修改全站根节点语言。

## 视觉与动画约束

- 不改变页面布局、字号、颜色、间距、卡片样式或响应式断点。
- 切换器沿用现有黑白、中性灰、细边框视觉语言。
- 不增加新的页面动画。
- 保留顶部标题的逐词入场和其余首屏元素淡入。
- 切换语言时只替换文字，不重新播放入场动画。

## 文案

| Key | English | 简体中文 |
|---|---|---|
| intro.eyebrow | MOTION DESIGNER · CHINA | 动效设计师 · 中国 |
| intro.headline | Motion Designer creating PV, game promotional visuals and cinematic motion graphics. | 动效设计师，专注于 PV、游戏宣传视觉与电影感动态图形。 |
| intro.availability | Available for motion design, compositing and promotional visual work. | 可承接动效设计、合成与宣传视觉相关工作。 |
| intro.focusLabel | Focus | 方向 |
| intro.toolsLabel | Tools | 工具 |
| showreel.label | SHOWREEL 2026 | 作品集锦 2026 |
| showreel.title | Motion Design / PV / Compositing / 3D | 动效设计 / PV / 合成 / 3D |
| showreel.description | A collection of motion design, PV and visual experiments. | 动效设计、PV 与视觉实验作品合集。 |
| showreel.playLabel | Play Showreel 2026 | 播放 2026 作品集锦 |
| selected.heading | Selected Works | 精选作品 |
| selected.description | A selection of projects that represent my motion design workflow. | 展示个人动效设计流程与能力的代表项目。 |
| selected.roleLabel | Role | 职责 |
| selected.toolsLabel | Tools | 工具 |
| selected.viewCaseStudy | View Case Study | 查看项目详情 |
| selected.linkLabel | View case study: {title} | 查看项目详情：{title} |
| archive.heading | All Works | 全部作品 |
| archive.empty | Work is currently being updated. | 作品正在更新中。 |
| contact.eyebrow | AVAILABLE FOR OPPORTUNITIES | 可接受工作机会 |
| contact.heading | Let's work together. | 期待与你合作。 |

`Focus` 和 `Tools` 后面的值来自当前页面定位或数据库，保持原文，不在本批次翻译。

## 技术边界

- 使用 `/works` 专用轻量字典和 React Context，不引入完整 i18n 依赖。
- 保持 `app/works/page.tsx` 为服务端页面，数据读取和 `force-static` / `revalidate` 不变。
- 只让需要读取当前语言的展示组件成为客户端组件。
- 不读取 Cookie，避免使 `/works` 动态化。
- 本地存储恢复发生在 hydration 后；服务端和首次 HTML 始终输出英文，以保持稳定静态输出。

## 验收标准

1. 首次访问 `/works` 显示英文。
2. 点击“中文”后，所有列出的固定文案立即变为中文，数据库内容不变。
3. 刷新页面后保留中文选择。
4. 点击 `EN` 后恢复英文并持久化。
5. 键盘可以聚焦并操作两个语言按钮，选中状态可被辅助技术识别。
6. 切换语言不触发页面导航、数据请求或入场动画重播。
7. 标题、Showreel、Selected Works、All Works、Contact 的布局在桌面端和移动端均无跳坏或溢出。
8. 现有测试、TypeScript 和生产构建通过。

