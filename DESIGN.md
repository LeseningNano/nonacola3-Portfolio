# nonacola3 · 页面设计规范

适用于这个视频作品集的页面和组件。动手前选定场景，开发后执行 [nonacola-ui](.agents/skills/nonacola-ui/SKILL.md) 的三端验收。项目的色值、尺寸和断点均为本网站的取舍。

## 场景与主次

- **访客**先看画面，再决定播放、浏览或联系。首页保留全屏影像、左下品牌与播放入口、右下作品与动态。桌面两组底部对齐，手机让影像占首屏，信息面板顺序下移。字幕要在亮帧和暗帧上都能读。作品与文章延续黑底、克制分隔和清晰的返回路径。
- **创作者**要快速找到作品、编辑并确认发布状态。工作台以 Fluent 2 为主，保留深浅双主题、像素标题、橙色主操作和紧凑列表。标题、筛选栏、列表外边缘共用一条对齐线。工具栏放全局操作，行尾放单项操作，删除与发布明确区分。编辑器保持保存状态和返回动作可见。
- **例子**。新增媒体列表时先用缩略图和名称辨认内容，再看类型、大小和引用。窄屏先把元信息移到第二行，再收起低频动作。不能丢掉名称、引用状态或操作入口。

## 依据与取舍

从 [Don Norman 的日常设计原则](https://jnd.org/preface-design-of-everyday-things-revised-edition/) 取用可见提示和操作反馈。公告中可跳转的文字有下划线，筛选有选中态，删除前能确认或取消。从 [Steve Krug 的网页可用性原则](https://sensible.com/dont-make-me-think/) 取用扫描阅读和熟悉的操作位置。作品与动态共用搜索、预览和更多菜单的位置，窄屏保留动作名称，减少用户猜图标的次数。

| 官方体系 | 采用的原则 | 在本项目的边界 |
| --- | --- | --- |
| [Fluent 2 布局](https://fluent2.microsoft.design/layout) · [令牌](https://fluent2.microsoft.design/design-tokens) | 以 4px 为节奏，用邻近关系分组。语义名映射到主题数值 | 主规范。保留 Base UI 组件和品牌色，避免引入额外 UI 库 |
| [Apple HIG 布局](https://developer.apple.com/design/human-interface-guidelines/layout) | 优先级、对齐、安全区、长文本的重排 | 首页底部留出安全区，标题放大时允许增高，不套用原生导航外观 |
| [Material 3 自适应窗口](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes) · [颜色角色](https://developer.android.com/design/ui/wear/guides/styles/color/roles-tokens) | 按可用宽度与高度决定单栏或双栏，背景和前景成对设计 | 使用项目现有 Web 断点。扣除侧栏后再判断可用空间，避免直接照搬 dp |
| [Carbon 2x Grid](https://carbondesignsystem.com/elements/2x-grid/overview/) · [数据表](https://carbondesignsystem.com/components/data-table/usage/) | 8px 大节奏，区分表级和行级动作，统一行高和列基线 | 适用于作品、动态和媒体。缩略图保留 16∶9，内容多时行高可增长 |

## Design Tokens

实际值由 [globals.css](app/globals.css)、[字体入口](app/layout.tsx) 和 Tailwind 现有主题提供。表内 px 按根字号 16px 折算。优先使用现有实用类和语义变量。修改共用值时更新本表和相关测试。

| 用途 | Token / 实用类 | 数值与用法 |
| --- | --- | --- |
| 字体 | `font-pixel`、`font-admin-mono`、`--font-montserrat` | Bitcount 仅用于品牌和短标题，JetBrains Mono 用于技术参数和数字，Montserrat 用于前台展示。正文 Inter，中文前台思源黑体，后台系统中文，正文预览跟随前台 |
| 字阶 | `text-xs`、`.admin-compact` / `--ui-action-text`、`text-sm`、`text-base`、`--ui-title` | 后台辅助信息、标签、计数和文件信息 12/16，紧凑操作 13/20，界面正文 14/20，阅读或移动输入 16/24，工作台标题 28/28。正文 400，按钮 500，重要标题 600。前台实景预览保留原字阶 |
| 图标 | `size-4`、`size-3.5` | 后台独立操作 16，带可见文字的操作 14。文字收起时切换至 16，并保留无障碍名称。小徽标、状态点、媒体占位图与前台品牌图形独立处理 |
| 间距 | `--spacing`，`gap-1/2/3/4/5/6/8/12` | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48。标签和字段 4–8，同组按钮 8，面板内部 16–24，跨组 24–32。图标光学补偿可用 2、6、10 |
| 栅格 | `--admin-sidebar-width`、`--ui-workbench-max`、`--ui-works-max`、`.page-cap` | 侧栏 224，工作区上限 1440，作品集上限 1200，动态内容上限 1792。后台主区左右等距，列表弹性列用 `minmax(0,1fr)` |
| 前台版心 | `--ui-page-gutter`、`.portfolio-works-frame`、`.portfolio-detail`、`--ui-footer-gap` | 页面横向留白依次为 20 / 32 / 48，动态页宽屏 64。正文从顶端 96 起，详情内容上限 1024。页脚与正文同边，间距只在页脚设置，手机 64，平板起 96。首页保留独立大屏构图 |
| 工作台间距 | `.admin-panel-body`、`--ui-panel-inset`、`.admin-list-rows` | 页头内容到首面板 24，工具栏到列表 16，工具栏和列表外壳内缩 8，行内容和字段横向内缩 12。普通内容面板内缩 16，640 起 20。编辑分组间 24 |
| 边框 | `--ui-rule`、`border-admin-line`、`border-admin-line-strong`、`--portfolio-line` | 面板单层 1px，控件用较强边线。列表行间只画一条直线，与行内容对齐。弹层用边框加投影，焦点另画 2px，不改变尺寸 |
| 圆角 | `--radius`、`rounded-lg`、`--ui-panel-radius` | 后台控件 6，普通前台组件 10，工作台大面板 12。首页 HUD 方角 |
| 阴影 | `--admin-shadow-card`、`--admin-shadow-pill` | `.admin-surface` 用卡片阴影，`.admin-pill-active` 用选中阴影。普通列表行用分隔线，避免层层叠加 |
| 控件 | `--ui-control`、`--ui-field`、`--ui-touch` | 紧凑操作 32，单行字段、筛选组和搜索框 36，小于 640 时 44。登录页在 768 以下保持 44。独立触控操作尽量给足 44，低于 24 必查间距和等效入口 |
| 动效 | `duration-150`、`duration-200`、`motion-reduce` | 反馈 150ms，主题切换 200ms。减少动态效果时跳过非必要位移，保持结果可见 |

### 颜色配对

前台沿用 `--portfolio-canvas` #0a0a0a、`--hud-canvas` #080809 和白色主体。暗底辅助信息用 `--portfolio-muted` #949494，分隔线用 `--portfolio-line` #262626。首页活动色只影响 HUD，信息面板共用 `.hud-panel`。后台用 `bg-admin-…` 和 `text-admin-…`，切换由 `data-admin-theme` 驱动，包括浮层。

| 角色（变量前缀 `--admin-`） | 深色 | 浅色 |
| --- | --- | --- |
| canvas / panel / raised | #09090b / #111114 / #18181c | #f4f4f6 / #ffffff / #f0f0f3 |
| fg / fg-2 / fg-3 | #f4f4f5 / #a1a1aa / #90909b | #111114 / #52525b / #686873 |
| accent / accent-fg | #ff5a1f / #09090b | #ea4c14 / #09090b |
| danger / danger-fg | #f43f5e / #09090b | #c11640 / #ffffff |
| line / line-strong | #232329 / #32323b | #e4e4e8 / #d1d1d8 |

主操作仅用一对强调色。正文链接用 `accent-text`。已保存、错误等用状态文字和图标共同说明。检查默认、悬停、按下、焦点、禁用、加载、错误。键盘焦点至少 2px 且不被裁切。普通文字达到 [4.5∶1，大字 3∶1](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)。检查 [24px 目标及间距例外](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)。

### 断点和检查

| Tailwind token | 可用布局 |
| --- | --- |
| 基础、`--breakpoint-sm` 40rem | 手机工作区边距 16，抽屉导航，搜索整行。640 起允许工具栏并排，放不下继续换行 |
| `--breakpoint-md` 48rem | 768 起侧栏固定，工作区边距 24，首页双区。平板侧栏占宽后表格仍可用紧凑行 |
| `--breakpoint-lg` 64rem | 1024 起工作区边距 32，可独立显示日期列 |
| `--breakpoint-xl` 80rem、`--breakpoint-2xl` 96rem | 1280 / 1536 起给预览和媒体更多空间，保持内容上限。编辑与预览并排前先检查可读宽度 |

文章、作品说明和编辑器预览共用正文样式。长链接与图注在栏内折行，表格和代码块各自在内容区横向滚动。图框、表框和章节分隔线使用同一条 1px 边线。作品封面缺失或加载失败时，保留 16∶9 画框、播放图标和原链接。作品页语言选项至少 44×44，当前语言有下划线。

首页双栏在 496px 及以下高度时压缩上下留白，给安全区留空间。双栏时公告按实际高度占位，避免遮挡作品。空间不足时作品与动态可滚动，保留个人信息入口。展开后整栏可滚动，键盘能回到首项，关闭按钮保持可见。减少动态效果时关闭平滑滚动。

每次检查 1440×900、820×1180、390×844，首页补测 844×390。改变断点行为时追加临界值前后 1px 和矮屏。观察同组边线误差是否超过 1px，文本省略是否丢失关键动作，页面有无意外横滚、遮挡、焦点越界。对照真实图片、文字和数据判断留白与主次。后台工作台两套主题分别验收。登录页使用固定深色。
