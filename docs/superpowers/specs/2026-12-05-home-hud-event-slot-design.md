# `/v2` 新片主题活动插槽（Home Event Slot）短设计稿

- 日期：2026-12-05
- 范围：为 `/v2` 首页 HUD 预埋代码驱动的主题活动插槽，默认关闭（`ACTIVE_HOME_EVENT = null`），发新片时修改单一配置文件并放入透明 Logo 即可生效，活动结束改回 `null` 一键复原。

## 意图与背景
每次发布重点新视频时，首页需要临时切换为匹配该作品气质的「限定主题大厅」氛围，并提供直达新片的醒目入口。由于发片频次不高且每支片子的自定义透明 Logo 与调性各不相同，采用轻量代码配置插槽而非后台 CMS 表单，既保持最高视觉自由度，又避免多余的数据库迁移与后台维护负担。

## 目标 / 非目标 / 反目标
- **目标**：
  - 新增 `lib/home-event.ts`，集中定义 `HomeEventConfig` 类型、安全链接校验与 `ACTIVE_HOME_EVENT` 开关（默认 `null`）。
  - 活动开启时，`HomeHud` 自动切换为限定主题态：
    1. **独立活动背景（可选）**：允许配置 `heroVideoUrl` / `heroPosterUrl` 临时覆盖背景视频与封面，不动数据库里的默认 Hero。
    2. **克制主题色氛围**：通过 CSS 变量 `--hud-accent` / `--hud-accent-fg` 仅点亮左上状态点、四角准星线、左下极轻环境光晕、直达按钮以及（可选）匹配新片的 `NEW` 角标；画布仍维持黑曜石极简暗调。
    3. **`nonacola3 | <联名位>`**：标题右侧用 1px 细竖杠隔开，支持**自定义透明 PNG/SVG Logo**（`type: "image"`）或**纯文字活动标题**（`type: "text"`）。
    4. **直达新片主入口**：紧贴标题与联名位正下方渲染高光主按钮（`▶ <cta.label> ↗`），此时 `WORKS` 自动退为暗玻璃态；桌面端按钮宽度与 `nonacola3 | 联名位` 整体齐宽对齐，手机端同样留在首屏展示。
    5. **左上状态微标**：从 `LIVE REEL` 切换为活动自定义文案（如 `NEW DROP // EP.01`）。
  - 活动关闭（`ACTIVE_HOME_EVENT = null`）时，渲染结果与当前 `/v2` 完全一致。
- **非目标**：
  - 不新增 Prisma Schema 或数据库迁移，不改动 `/dashboard/settings` 后台表单。
  - 不预置多套活动专题页或复杂交互彩蛋（真需要时可基于该插槽按次扩展）。
  - 不改动旧首页 `/`。
- **反目标**：
  - 禁止默认关闭态下出现多余空容器、额外边距或任何视觉偏移。
  - 禁止接受不安全的 `cta.href` 协议（仅允许站内 `/` 路径或 `https://` 外链）。
  - 禁止自定义透明 Logo 撑爆窄屏手机宽度或破坏桌面端按钮与标题的左右对齐。

## 约束
- 保持 `app/v2/page.tsx` 为 `force-static` + `revalidate = 300`，不增加额外客户端数据负担。
- 不破坏已验收的 2K 阶梯缩放、常态压暗 + 悬停加深、以及手机端两段式首屏/下滑弹出交互。
- 复用既有 `IntentPrefetchLink`（站内直达）与外部链接安全属性（`target="_blank" rel="noopener noreferrer"`）。

## 方案对比（Approaches）
1. **方案 A（已选）：代码侧轻量插槽 `lib/home-event.ts`（默认 `null`）**
   - 取舍：零数据库/后台负担，支持任意自定义透明 Logo 与按次特化；发片时 5 分钟填配置上线、改回 `null` 即复原。
2. **方案 B（未选）：发片当天从零临时写**
   - 取舍：零前置代码，但发片时需要临时返工联名位对齐、按钮层级切换与 2K/手机适配。
3. **方案 C（未选）：后台 CMS 表单驱动**
   - 取舍：运营零改代码，但限制透明 Logo 与氛围定制自由度，且引入额外的 Schema 与表单维护成本。

## 核心数据结构（`lib/home-event.ts`）
```ts
export type HomeEventCoBrand =
  | { type: "image"; src: string; alt: string; width: number; height: number }
  | { type: "text"; kicker?: string; title: string };

export interface HomeEventConfig {
  id: string;
  railLabel: string;
  accent: string;
  accentForeground: string;
  coBrand: HomeEventCoBrand;
  cta: { label: string; href: string };
  featuredWorkId?: string;
  heroVideoUrl?: string | null;
  heroPosterUrl?: string | null;
}

export const ACTIVE_HOME_EVENT: HomeEventConfig | null = null;
```

## 留给实现者决定的细节
- 联名透明 Logo 的高度按标题字号比例缩放（如 `h-7 sm:h-9 lg:h-11 xl:h-14 2xl:h-16 min-[2000px]:h-[4.5rem] w-auto max-w-[42vw] md:max-w-[260px] object-contain`），兼顾横版/方版透明 Logo 且避免手机端溢出。
- 主题色极轻光晕与边框使用 `color-mix(in srgb, var(--hud-accent) ...)` 配合安全回退，避免在 Tailwind 中硬编码主题色值。
- 单元测试需同时覆盖 `ACTIVE_HOME_EVENT = null`（零变化）、文本联名活动态、透明 Logo 图片联名活动态、以及非法 `cta.href` 过滤。
