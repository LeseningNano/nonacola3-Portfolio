import { isFrameKey } from "@/lib/admin-media-source";
import { buildR2PublicUrl, normalizeR2PublicUrl, sanitizeEnvValue } from "@/lib/r2-url";

export function frameLibraryBase(
  publicUrl = sanitizeEnvValue(process.env.R2_PUBLIC_URL) || sanitizeEnvValue(process.env.NEXT_PUBLIC_R2_PUBLIC_URL),
): string | null {
  try {
    const base = new URL(normalizeR2PublicUrl(publicUrl));
    if (base.protocol !== "https:" || base.username || base.password || /[?#]/.test(base.href)) return null;
    return base.origin + base.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

// Only the configured library can supply a frame. A browser-supplied URL is
// never used as the upstream origin, even when following redirects.
export async function readFrameSource(
  request: Request,
  publicUrl?: string,
  load: typeof fetch = fetch,
) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isFrameKey(key)) {
    return new Response(null, { status: 400 });
  }
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d{1,15}-\d{0,15}|-\d{1,15})$/.test(range)) {
    return new Response(null, { status: 416 });
  }

  try {
    const base = frameLibraryBase(publicUrl);
    if (!base) {
      return new Response(null, { status: 503 });
    }
    const source = await load(buildR2PublicUrl(key, base), {
      method: "GET",
      headers: { "Accept-Encoding": "identity", ...(range ? { Range: range } : {}) },
      redirect: "error",
      signal: request.signal,
      cache: "no-store",
    });
    if (!source.body || ![200, 206].includes(source.status)) {
      await source.body?.cancel();
      return new Response(null, { status: [404, 416].includes(source.status) ? source.status : 502 });
    }
    const headers = new Headers({
      "Content-Type": /\.mp4$/i.test(key) ? "video/mp4" : "video/webm",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
    });
    for (const name of ["Content-Range", "Content-Length"]) {
      const value = source.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(source.body, { status: source.status, headers });
  } catch {
    return new Response(null, { status: 502 });
  }
}
