import { buildNewsTimeline } from "@/lib/news-timeline";
import type { PostItem } from "@/lib/types";

export const HOME_HUD_NEWS_LIMIT = 2;

export interface HudNewsEntry {
  id: string;
  kind: "article" | "short";
  date: string;
  text: string;
  href: string | null;
}

export function formatWorksCount(count: number): string {
  const wholeCount = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  return String(wholeCount).padStart(2, "0");
}

export function buildHudNewsItems(posts: PostItem[], limit = HOME_HUD_NEWS_LIMIT): HudNewsEntry[] {
  return buildNewsTimeline(posts, limit).map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    date: entry.date,
    text: entry.kind === "article" ? entry.title ?? entry.text : entry.text,
    href: entry.kind === "article" ? `/news/${entry.id}` : null,
  }));
}
