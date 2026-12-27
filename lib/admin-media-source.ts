import type { MediaFile, MediaReference } from "@/lib/admin-media";
import { sanitizeUploadKey } from "@/lib/r2-url";

export function isFrameKey(key: string): boolean {
  return key.startsWith("uploads/") && sanitizeUploadKey(key) === key && /\.(mp4|webm)$/i.test(key);
}

// Capture can be requested as soon as the video is ready, before inventory loads.
export function resolveFrameKey(
  videoUrl: string,
  libraryBase: string | null,
  files?: readonly Pick<MediaFile, "url" | "pathname">[],
): string | undefined {
  if (libraryBase && videoUrl.startsWith(libraryBase + "/")) {
    const key = videoUrl.slice(libraryBase.length + 1).split(/[?#]/, 1)[0];
    if (isFrameKey(key)) return key;
  }
  const match = files?.find((file) => file.url === videoUrl);
  return match && isFrameKey(match.pathname) ? match.pathname : undefined;
}

export type MediaSourceKind = "empty" | "library-image" | "library-video" | "library-file" | "bilibili" | "youtube" | "local" | "external";
export type MediaSource = { kind: MediaSourceKind; name: string; detail: string };

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|avif|svg)$/i;
const VIDEO_EXTENSION = /\.(mp4|webm|mov|avi|m4v|ogv)$/i;
const LIBRARY_HOST_SUFFIXES = [".blob.vercel-storage.com", ".r2.dev"];

function isLibraryHost(host: string): boolean {
  const configured = process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? process.env.R2_PUBLIC_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" && host === parsed.hostname.toLowerCase()) return true;
    } catch {
      // ignore invalid env
    }
  }
  return LIBRARY_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}

function lastSegment(pathname: string): string {
  const segment = pathname.split("/").filter(Boolean).pop() ?? pathname;
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function mediaFileName(pathname: string) {
  const name = lastSegment(pathname);
  return name.replace(/^work-(?:image|video)-\d{13}-/i, "") || name;
}

export function mediaReferenceHref({ kind, id }: Pick<MediaReference, "kind" | "id">): string {
  if (kind === "hero" || kind === "hero-poster") return "/dashboard/home";
  if (kind === "showreel" || kind === "showreel-poster") return "/dashboard/works";
  const section = kind === "post-body" ? "news" : "works";
  return `/dashboard/${section}/${encodeURIComponent(id)}/edit`;
}

// 把媒体地址转成界面可读的名称，替代直接展示原始 URL
export function describeMediaSource(value: string): MediaSource {
  let raw = value.trim();
  if (!raw) return { kind: "empty", name: "未设置", detail: "" };

  const iframeSrc = raw.match(/src=["']([^"']+)["']/)?.[1];
  if (iframeSrc) raw = iframeSrc;
  if (raw.startsWith("//")) raw = `https:${raw}`;

  if (raw.startsWith("/")) {
    return { kind: "local", name: lastSegment(raw.split(/[?#]/, 1)[0] ?? raw), detail: "站内文件" };
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { kind: "external", name: raw, detail: "外部链接" };
  }

  const host = url.hostname.toLowerCase();

  if (isLibraryHost(host)) {
    const name = lastSegment(url.pathname);
    const kind = VIDEO_EXTENSION.test(name) ? "library-video" : IMAGE_EXTENSION.test(name) ? "library-image" : "library-file";
    return { kind, name, detail: "媒体库" };
  }

  if (host === "b23.tv" || host === "bilibili.com" || host.endsWith(".bilibili.com")) {
    const bvid = url.pathname.match(/\/video\/(BV[a-zA-Z0-9]+)/)?.[1] ?? url.searchParams.get("bvid");
    return { kind: "bilibili", name: bvid ? `Bilibili · ${bvid}` : `Bilibili · ${host}${url.pathname}`, detail: "嵌入链接" };
  }

  if (host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com")) {
    const id = host === "youtu.be"
      ? url.pathname.split("/").filter(Boolean)[0]
      : url.searchParams.get("v") ?? url.pathname.match(/\/embed\/([^/?]+)/)?.[1];
    if (id) return { kind: "youtube", name: `YouTube · ${id}`, detail: "嵌入链接" };
  }

  return { kind: "external", name: host, detail: "外部链接" };
}
