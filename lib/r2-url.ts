export const R2_CACHE_CONTROL = "public, max-age=31536000, immutable";
export const MAX_MEDIA_UPLOAD_BYTES = 500 * 1024 * 1024; // 500MB

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-msvideo",
  "video/x-m4v",
  "video/ogg",
]);

export function sanitizeEnvValue(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function ensureHttpsPrefix(value: string): string {
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

export function normalizeR2Endpoint(rawEndpoint: string, bucket: string): string {
  const cleaned = ensureHttpsPrefix(sanitizeEnvValue(rawEndpoint)).replace(/\/+$/, "");
  const suffix = `/${bucket}`;
  return cleaned.endsWith(suffix) ? cleaned.slice(0, -suffix.length) : cleaned;
}

export function normalizeR2PublicUrl(rawUrl: string): string {
  return ensureHttpsPrefix(sanitizeEnvValue(rawUrl)).replace(/\/+$/, "");
}

export function formatStorageError(prefix: string, error: unknown): string {
  if (!(error instanceof Error)) return prefix;
  const coded = error as Error & { Code?: unknown; code?: unknown };
  const code =
    typeof coded.Code === "string"
      ? coded.Code
      : typeof coded.code === "string"
        ? coded.code
        : error.name && error.name !== "Error"
          ? error.name
          : "";
  const message = error.message.trim().slice(0, 180);
  if (code && message && !message.includes(code)) {
    return `${prefix}: ${code} — ${message}`;
  }
  if (message) return `${prefix}: ${message}`;
  if (code) return `${prefix}: ${code}`;
  return prefix;
}

export function buildR2PublicUrl(key: string, publicUrl: string): string {
  const base = normalizeR2PublicUrl(publicUrl);
  const encodedKey = key
    .replace(/^\/+/, "")
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${base}/${encodedKey}`;
}

export function extractR2KeyFromUrl(value: string, publicUrl: string): string | null {
  try {
    const target = new URL(value);
    const base = new URL(normalizeR2PublicUrl(publicUrl));
    if (
      target.protocol !== "https:" ||
      target.username !== "" ||
      target.password !== "" ||
      target.hostname.toLowerCase() !== base.hostname.toLowerCase()
    ) {
      return null;
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    let relativePath = target.pathname;
    if (basePath && basePath !== "/") {
      if (!relativePath.startsWith(`${basePath}/`)) return null;
      relativePath = relativePath.slice(basePath.length);
    }

    const segments = relativePath
      .replace(/^\/+/, "")
      .split("/")
      .filter(Boolean)
      .map((segment) => decodeURIComponent(segment));

    if (segments.length === 0) return null;
    if (
      segments.some(
        (segment) =>
          segment === "." ||
          segment === ".." ||
          segment.includes("/") ||
          segment.includes("\\"),
      )
    ) {
      return null;
    }

    return segments.join("/");
  } catch {
    return null;
  }
}

export function sanitizeUploadKey(rawPathname: string): string | null {
  const trimmed = rawPathname.trim().replace(/^\/+/, "");
  if (!trimmed || trimmed.length > 300 || trimmed.includes("\\")) return null;

  const segments = trimmed.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  if (segments.some((segment) => segment === "." || segment === "..")) return null;

  const cleaned = segments.map((segment) =>
    segment.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_"),
  );
  if (cleaned.some((segment) => !segment || segment === "." || segment === "..")) return null;

  return cleaned.join("/");
}

export function isAllowedUploadContentType(contentType: string): boolean {
  return ALLOWED_UPLOAD_MIME_TYPES.has(contentType.trim().toLowerCase());
}
