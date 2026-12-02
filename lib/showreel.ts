export const DEFAULT_SHOWREEL_POSTER_URL = "/hero-poster.webp";

export function resolveShowreel(record: { showreelUrl: string; videoType: string; posterUrl?: string | null; duration?: string | null } | null) {
  return {
    showreelUrl: record?.showreelUrl ?? "",
    videoType: record?.videoType === "upload" ? "upload" as const : "url" as const,
    posterUrl: record?.posterUrl?.trim() || DEFAULT_SHOWREEL_POSTER_URL,
    duration: record?.duration?.trim() || "",
  };
}

export function createShowreelMetaUpdate(posterUrl: string | null | undefined, duration: string | null | undefined) {
  return {
    ...(posterUrl === undefined ? {} : { posterUrl: posterUrl?.trim() || null }),
    ...(duration === undefined ? {} : { duration: duration?.trim() || null }),
  };
}
