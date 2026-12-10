export const DEFAULT_HERO_POSTER_URL = "/hero-poster.webp";

export function resolveHeroMedia(
  hero: { blobUrl: string; posterUrl?: string | null } | null,
): { blobUrl: string; posterUrl: string } | null {
  if (!hero) return null;
  return {
    blobUrl: hero.blobUrl,
    posterUrl: hero.posterUrl?.trim() || DEFAULT_HERO_POSTER_URL,
  };
}

export function createHeroPosterUpdate(posterUrl: string | null | undefined) {
  return posterUrl === undefined ? {} : { posterUrl: posterUrl?.trim() || null };
}

export function computePosterFrameSize(
  videoWidth: number,
  videoHeight: number,
  maxDimension = 1600,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(videoWidth) ||
    !Number.isFinite(videoHeight) ||
    videoWidth <= 0 ||
    videoHeight <= 0 ||
    !Number.isFinite(maxDimension) ||
    maxDimension <= 0
  ) {
    return null;
  }
  const scale = Math.min(1, maxDimension / Math.max(videoWidth, videoHeight));
  return {
    width: Math.max(1, Math.round(videoWidth * scale)),
    height: Math.max(1, Math.round(videoHeight * scale)),
  };
}

export function formatStageTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}
