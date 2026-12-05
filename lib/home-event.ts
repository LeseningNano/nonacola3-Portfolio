export type HomeEventCoBrand =
  | {
      type: "image";
      src: string;
      alt: string;
      width: number;
      height: number;
    }
  | {
      type: "text";
      kicker?: string;
      title: string;
    };

export interface HomeEventConfig {
  id: string;
  railLabel: string;
  accent: string;
  accentForeground: string;
  coBrand: HomeEventCoBrand;
  cta: {
    label: string;
    href: string;
  };
  featuredWorkId?: string;
  heroVideoUrl?: string | null;
  heroPosterUrl?: string | null;
}

export interface ResolvedHomeEvent {
  id: string;
  railLabel: string;
  accent: string;
  accentForeground: string;
  coBrand: HomeEventCoBrand | null;
  cta: {
    label: string;
    href: string;
    external: boolean;
  } | null;
  featuredWorkId: string | null;
  heroVideoUrl: string | null;
  heroPosterUrl: string | null;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const DEFAULT_ACCENT = "#ffffff";
const DEFAULT_ACCENT_FG = "#0a0a0a";
const DEFAULT_RAIL_LABEL = "FEATURED";

/**
 * 新片发布主题活动开关：
 * - 默认 `null`：保持常态黑白极简 HUD 大厅。
 * - 发片时填入配置对象（把透明 PNG/SVG Logo 放进 `public/events/`），活动结束改回 `null` 即可复原。
 */
export const ACTIVE_HOME_EVENT: HomeEventConfig | null = null;

function sanitizeHexColor(value: string | null | undefined, fallback: string): string {
  const trimmed = value?.trim() ?? "";
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeOptionalString(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

const INTERNAL_BASE_ORIGIN = "https://nonacola3.local";

export function resolveHomeEventHref(href: string): { href: string; external: boolean } | null {
  const trimmed = href.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) return null;
    try {
      const parsed = new URL(trimmed, INTERNAL_BASE_ORIGIN);
      if (parsed.origin !== INTERNAL_BASE_ORIGIN) return null;
      return { href: `${parsed.pathname}${parsed.search}${parsed.hash}`, external: false };
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return { href: parsed.toString(), external: true };
  } catch {
    return null;
  }
}

function resolveCoBrand(coBrand: HomeEventCoBrand | null | undefined): HomeEventCoBrand | null {
  if (!coBrand) return null;

  if (coBrand.type === "image") {
    const safeSrc = resolveHomeEventHref(coBrand.src);
    if (
      !safeSrc ||
      !Number.isFinite(coBrand.width) ||
      !Number.isFinite(coBrand.height) ||
      coBrand.width <= 0 ||
      coBrand.height <= 0
    ) {
      return null;
    }
    return {
      type: "image",
      src: safeSrc.href,
      alt: coBrand.alt.trim(),
      width: Math.round(coBrand.width),
      height: Math.round(coBrand.height),
    };
  }

  const title = sanitizeOptionalString(coBrand.title);
  if (!title) return null;
  const kicker = sanitizeOptionalString(coBrand.kicker);
  return kicker ? { type: "text", kicker, title } : { type: "text", title };
}

export function resolveActiveHomeEvent(
  event: HomeEventConfig | null | undefined,
): ResolvedHomeEvent | null {
  if (!event) return null;

  const id = sanitizeOptionalString(event.id);
  if (!id) return null;

  const ctaLabel = sanitizeOptionalString(event.cta?.label);
  const ctaLink = event.cta ? resolveHomeEventHref(event.cta.href) : null;

  return {
    id,
    railLabel: sanitizeOptionalString(event.railLabel) ?? DEFAULT_RAIL_LABEL,
    accent: sanitizeHexColor(event.accent, DEFAULT_ACCENT),
    accentForeground: sanitizeHexColor(event.accentForeground, DEFAULT_ACCENT_FG),
    coBrand: resolveCoBrand(event.coBrand),
    cta: ctaLabel && ctaLink ? { label: ctaLabel, href: ctaLink.href, external: ctaLink.external } : null,
    featuredWorkId: sanitizeOptionalString(event.featuredWorkId),
    heroVideoUrl: event.heroVideoUrl ? resolveHomeEventHref(event.heroVideoUrl)?.href ?? null : null,
    heroPosterUrl: event.heroPosterUrl ? resolveHomeEventHref(event.heroPosterUrl)?.href ?? null : null,
  };
}
