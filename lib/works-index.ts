import type { VideoRow } from "@/lib/types";

export interface WorkYearGroup {
  label: string;
  works: VideoRow[];
}

export interface FilmographyEntry {
  work: VideoRow;
  sequence: number;
}

export interface WorkFilmographyGroup {
  label: string;
  entries: FilmographyEntry[];
}

export function createFilmography(
  groups: WorkYearGroup[]
): WorkFilmographyGroup[] {
  let sequence = 0;
  return groups.map((group) => ({
    label: group.label,
    entries: group.works.map((work) => ({ work, sequence: ++sequence })),
  }));
}

export function selectFeaturedWorks(videos: VideoRow[]): VideoRow[] {
  return videos.filter((video) => video.featured);
}

export function groupWorksByYear(videos: VideoRow[]): WorkYearGroup[] {
  const dated = new Map<number, VideoRow[]>();
  const other: VideoRow[] = [];

  for (const video of videos) {
    if (!video.date) {
      other.push(video);
      continue;
    }
    const year = new Date(video.date).getUTCFullYear();
    const group = dated.get(year) ?? [];
    group.push(video);
    dated.set(year, group);
  }

  const groups = [...dated.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, works]) => ({ label: String(year), works }));

  if (other.length > 0) groups.push({ label: "Other", works: other });
  return groups;
}

export function normalizeShowreelType(
  value: string | null | undefined
): "url" | "upload" {
  return value === "upload" ? "upload" : "url";
}

const ALLOWED_THUMBNAIL_HOSTS = new Set([
  "kq4mwotlyfyzycmp.public.blob.vercel-storage.com",
  "pub-4eb26279b2994d1388bb980fd32e4e01.r2.dev",
]);

function isConfiguredR2Host(hostname: string): boolean {
  const raw = process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? process.env.R2_PUBLIC_URL;
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && parsed.hostname.toLowerCase() === hostname.toLowerCase();
  } catch {
    return false;
  }
}

export function isAllowedThumbnailSource(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      (ALLOWED_THUMBNAIL_HOSTS.has(host) || isConfiguredR2Host(host)) &&
      url.username === "" &&
      url.password === "" &&
      url.port === ""
    );
  } catch {
    return false;
  }
}

export function createThumbnailProxyPath(source: string): string | null {
  if (!isAllowedThumbnailSource(source)) return null;
  return `/media/thumbnail?url=${encodeURIComponent(source)}`;
}

export async function createThumbnailProxyResponse(
  source: string,
  fetcher: typeof fetch = fetch
): Promise<Response> {
  if (!isAllowedThumbnailSource(source)) {
    return new Response("Invalid thumbnail source", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetcher(source, {
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return new Response("Thumbnail origin unavailable", { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !contentType.toLowerCase().startsWith("image/")) {
    return new Response("Invalid thumbnail response", { status: 502 });
  }

  const headers = new Headers({
    "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400",
    "Content-Type": contentType,
    "Pages-Cache-Control": "public, s-maxage=2592000",
    "X-Content-Type-Options": "nosniff",
  });
  const etag = upstream.headers.get("etag");
  if (etag) headers.set("ETag", etag);

  return new Response(upstream.body, { status: 200, headers });
}

export function getWorkYear(date: string | null): string | null {
  if (!date) return null;
  const year = new Date(date).getUTCFullYear();
  return Number.isNaN(year) ? null : String(year);
}

export function formatWorkMeta(parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

// /works 精选横向胶片：按滚动位置取最近的卡片序号，并限制在有效范围内
export function getReelIndex(scrollLeft: number, step: number, count: number): number {
  if (count <= 0 || step <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(scrollLeft / step)));
}

export function formatReelCounter(index: number, count: number): { current: string; total: string } {
  const pad = (value: number) => String(value).padStart(2, "0");
  return { current: pad(index + 1), total: pad(count) };
}
