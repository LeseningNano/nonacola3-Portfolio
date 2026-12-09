import assert from "node:assert/strict";
import test from "node:test";
import {
  buildR2PublicUrl,
  extractR2KeyFromUrl,
  formatStorageError,
  isAllowedUploadContentType,
  normalizeR2Endpoint,
  normalizeR2PublicUrl,
  sanitizeEnvValue,
  sanitizeUploadKey,
} from "../lib/r2-url";
import { normalizeManagedBlobUrl } from "../lib/admin-media";
import { isAllowedThumbnailSource } from "../lib/works-index";

const R2_PUBLIC = "https://pub-4eb26279b2994d1388bb980fd32e4e01.r2.dev";

test("normalizeR2Endpoint strips trailing slashes, quotes, and optional bucket suffix", () => {
  assert.equal(
    normalizeR2Endpoint("https://acct.r2.cloudflarestorage.com/nonacola3-media/", "nonacola3-media"),
    "https://acct.r2.cloudflarestorage.com",
  );
  assert.equal(
    normalizeR2Endpoint("https://acct.r2.cloudflarestorage.com/", "nonacola3-media"),
    "https://acct.r2.cloudflarestorage.com",
  );
  assert.equal(
    normalizeR2Endpoint('"acct.r2.cloudflarestorage.com/nonacola3-media"', "nonacola3-media"),
    "https://acct.r2.cloudflarestorage.com",
  );
  assert.equal(sanitizeEnvValue(' "nonacola3-media" '), "nonacola3-media");
  assert.equal(normalizeR2PublicUrl('"pub-abc.r2.dev/"'), "https://pub-abc.r2.dev");
});

test("formatStorageError returns safe concise diagnostics", () => {
  assert.equal(
    formatStorageError("Failed to load media inventory", new Error("Missing R2 env: R2_ENDPOINT, R2_BUCKET")),
    "Failed to load media inventory: Missing R2 env: R2_ENDPOINT, R2_BUCKET",
  );
  const coded = Object.assign(new Error("Access Denied"), { Code: "AccessDenied" });
  assert.equal(
    formatStorageError("Failed to load media inventory", coded),
    "Failed to load media inventory: AccessDenied — Access Denied",
  );
});

test("buildR2PublicUrl encodes path segments without escaping slashes", () => {
  assert.equal(
    normalizeR2PublicUrl(`${R2_PUBLIC}/`),
    R2_PUBLIC,
  );
  assert.equal(
    buildR2PublicUrl("/uploads/hero 1.mp4", `${R2_PUBLIC}/`),
    `${R2_PUBLIC}/uploads/hero%201.mp4`,
  );
  assert.equal(
    buildR2PublicUrl("uploads/封面.webp", R2_PUBLIC),
    `${R2_PUBLIC}/uploads/%E5%B0%81%E9%9D%A2.webp`,
  );
});

test("extractR2KeyFromUrl accepts matching HTTPS public URLs and rejects spoofing or traversal", () => {
  assert.equal(
    extractR2KeyFromUrl(`${R2_PUBLIC}/uploads/hero%201.mp4`, R2_PUBLIC),
    "uploads/hero 1.mp4",
  );
  assert.equal(
    extractR2KeyFromUrl(`${R2_PUBLIC}/uploads/hero.mp4`, `${R2_PUBLIC}/`),
    "uploads/hero.mp4",
  );
  assert.equal(
    extractR2KeyFromUrl(`http://pub-4eb26279b2994d1388bb980fd32e4e01.r2.dev/uploads/hero.mp4`, R2_PUBLIC),
    null,
  );
  assert.equal(
    extractR2KeyFromUrl("https://evil.r2.dev/uploads/hero.mp4", R2_PUBLIC),
    null,
  );
  assert.equal(
    extractR2KeyFromUrl(`${R2_PUBLIC}/uploads/..%2Fsecret`, R2_PUBLIC),
    null,
  );
  assert.equal(
    extractR2KeyFromUrl(`${R2_PUBLIC}/`, R2_PUBLIC),
    null,
  );
});

test("sanitizeUploadKey normalizes filenames and blocks path traversal", () => {
  assert.equal(sanitizeUploadKey("uploads/hero-123.mp4"), "uploads/hero-123.mp4");
  assert.equal(sanitizeUploadKey("/uploads/my file (1).webp"), "uploads/my_file_1_.webp");
  assert.equal(sanitizeUploadKey("../etc/passwd"), null);
  assert.equal(sanitizeUploadKey("uploads\\hero.mp4"), null);
  assert.equal(sanitizeUploadKey("   "), null);
});

test("isAllowedUploadContentType permits images and videos only", () => {
  assert.equal(isAllowedUploadContentType("video/mp4"), true);
  assert.equal(isAllowedUploadContentType("IMAGE/WEBP"), true);
  assert.equal(isAllowedUploadContentType("text/html"), false);
  assert.equal(isAllowedUploadContentType("application/javascript"), false);
});

test("R2 public URLs are accepted as managed media and thumbnail sources", () => {
  const url = `${R2_PUBLIC}/uploads/thumb.webp`;
  assert.equal(normalizeManagedBlobUrl(url), url);
  assert.equal(normalizeManagedBlobUrl("https://r2.dev/uploads/thumb.webp"), null);
  assert.equal(isAllowedThumbnailSource(url), true);
  assert.equal(isAllowedThumbnailSource("https://evil.example/thumb.webp"), false);
});
