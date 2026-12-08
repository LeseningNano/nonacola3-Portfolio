import { buildNewsTimeline } from "@/lib/news-timeline";
import type { PostItem } from "@/lib/types";
import { createThumbnailProxyPath, formatWorkMeta, getWorkYear } from "@/lib/works-index";

export const HOME_HUD_NEWS_LIMIT = 2;
export const HOME_HUD_WORKS_LIMIT = 2;

export interface HudNewsEntry {
  id: string;
  kind: "article" | "short";
  date: string;
  text: string;
  href: string | null;
}

export interface HudWorkSource {
  id: string;
  title: string;
  category: string;
  thumbnail: string | null;
  date: Date | string | null;
  createdAt: Date | string;
}

export interface HudWorkEntry {
  id: string;
  title: string;
  thumbnail: string | null;
  meta: string;
  href: string;
}

export function formatWorksCount(count: number): string {
  const wholeCount = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  return String(wholeCount).padStart(2, "0");
}

function toTimestamp(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function toIsoDate(value: Date | string | null | undefined): string | null {
  const ms = toTimestamp(value);
  return ms === null ? null : new Date(ms).toISOString();
}

export function buildHudLatestWorks(
  videos: HudWorkSource[],
  limit = HOME_HUD_WORKS_LIMIT,
): HudWorkEntry[] {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
  if (safeLimit === 0) return [];

  return videos
    .map((video, index) => {
      const dateMs = toTimestamp(video.date);
      const createdMs = toTimestamp(video.createdAt);
      return {
        video,
        index,
        primaryMs: dateMs ?? createdMs ?? Number.NEGATIVE_INFINITY,
        createdMs: createdMs ?? Number.NEGATIVE_INFINITY,
      };
    })
    .sort((a, b) => {
      if (b.primaryMs !== a.primaryMs) return b.primaryMs - a.primaryMs;
      if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
      return a.index - b.index;
    })
    .slice(0, safeLimit)
    .map(({ video }) => ({
      id: video.id,
      title: video.title,
      thumbnail: video.thumbnail
        ? createThumbnailProxyPath(video.thumbnail) ?? video.thumbnail
        : null,
      meta: formatWorkMeta([getWorkYear(toIsoDate(video.date)), video.category]),
      href: `/works/${video.id}?from=home`,
    }));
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
