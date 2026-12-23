import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildCompressionSummary,
  compressVideoFile,
  computeCompressedVideoDimensions,
  describeCompressionStatus,
  formatFileSizeMB,
  shouldCapFrameRate,
  shouldUseCompressedVideo,
  VIDEO_COMPRESSION_PRESETS,
} from "../lib/compress-video";

test("computeCompressedVideoDimensions caps longest side to even H.264 dimensions without upscaling", () => {
  assert.deepEqual(computeCompressedVideoDimensions(3840, 2160, 1920), { width: 1920, height: 1080 });
  assert.deepEqual(computeCompressedVideoDimensions(2560, 1440, 1920), { width: 1920, height: 1080 });
  assert.deepEqual(computeCompressedVideoDimensions(2160, 3840, 1920), { width: 1080, height: 1920 });
  assert.equal(computeCompressedVideoDimensions(1920, 1080, 1920), null);
  assert.equal(computeCompressedVideoDimensions(1280, 720, 1920), null);
  assert.deepEqual(computeCompressedVideoDimensions(1281, 721, 1920), { width: 1280, height: 720 });
  assert.equal(computeCompressedVideoDimensions(0, 1080, 1920), null);
});

test("shouldCapFrameRate preserves 24fps and 30fps while capping 60fps hero backgrounds", () => {
  assert.equal(shouldCapFrameRate(23.976, 30), undefined);
  assert.equal(shouldCapFrameRate(24, 30), undefined);
  assert.equal(shouldCapFrameRate(30, 30), undefined);
  assert.equal(shouldCapFrameRate(30.5, 30), undefined);
  assert.equal(shouldCapFrameRate(60, 30), 30);
  assert.equal(shouldCapFrameRate(59.94, 30), 30);
  assert.equal(shouldCapFrameRate(60, 60), undefined);
  assert.equal(shouldCapFrameRate(120, 60), 60);
});

test("shouldUseCompressedVideo accepts only strictly smaller non-empty outputs", () => {
  assert.equal(shouldUseCompressedVideo(66_000_000, 8_400_000), true);
  assert.equal(shouldUseCompressedVideo(10_000_000, 10_000_000), false);
  assert.equal(shouldUseCompressedVideo(10_000_000, 12_000_000), false);
  assert.equal(shouldUseCompressedVideo(10_000_000, 0), false);
});

test("formatFileSizeMB and buildCompressionSummary format real savings cleanly", () => {
  assert.equal(formatFileSizeMB(66 * 1024 * 1024), "66.0 MB");
  assert.equal(formatFileSizeMB(0), "0.0 MB");

  const summary = buildCompressionSummary({
    file: new File(["x"], "hero.mp4", { type: "video/mp4" }),
    compressed: true,
    preset: "hero",
    originalBytes: 66 * 1024 * 1024,
    finalBytes: 8.4 * 1024 * 1024,
  });
  assert.equal(summary, "已压缩 66.0 MB → 8.4 MB（节省 87%）");

  assert.equal(
    describeCompressionStatus({
      file: new File(["x"], "hero.mp4", { type: "video/mp4" }),
      compressed: false,
      preset: "hero",
      originalBytes: 66 * 1024 * 1024,
      finalBytes: 66 * 1024 * 1024,
      reason: "error",
    }),
    "编码不兼容，已回退原文件 · 66.0 MB",
  );
});

test("mediabunny Quality with explicit { bitrate } resolves to exact finite bitrate instead of Infinity", async () => {
  const { Quality } = await import("mediabunny");
  const heroQuality = new Quality({ bitrate: VIDEO_COMPRESSION_PRESETS.hero.videoBitrate });
  const rateControl = (
    heroQuality as unknown as {
      _toVideoRateControl: (codec: string, width: number, height: number) => { bitrate: number };
    }
  )._toVideoRateControl("avc", 1920, 1080);
  assert.equal(rateControl.bitrate, VIDEO_COMPRESSION_PRESETS.hero.videoBitrate);
  assert.equal(Number.isFinite(rateControl.bitrate), true);
});

test("compressVideoFile bypasses on original preset or when WebCodecs is unavailable", async () => {
  const sample = new File([new Uint8Array(2 * 1024 * 1024)], "clip.mp4", { type: "video/mp4" });

  const orig = await compressVideoFile(sample, { preset: "original" });
  assert.equal(orig.compressed, false);
  assert.equal(orig.reason, "original-preset");
  assert.equal(orig.file, sample);

  // Node runtime does not define VideoEncoder/VideoDecoder -> clean fallback
  const unsupported = await compressVideoFile(sample, { preset: "hero" });
  assert.equal(unsupported.compressed, false);
  assert.equal(unsupported.reason, "unsupported-browser");
  assert.equal(unsupported.file, sample);
});

test("video compression presets and admin upload wiring match Hero/Library defaults", () => {
  assert.equal(VIDEO_COMPRESSION_PRESETS.hero.discardAudio, true);
  assert.equal(VIDEO_COMPRESSION_PRESETS.standard.discardAudio, false);

  const picker = readFileSync(new URL("../components/admin/media-picker.tsx", import.meta.url), "utf8");
  const library = readFileSync(new URL("../components/admin/media-library.tsx", import.meta.url), "utf8");
  const home = readFileSync(new URL("../components/admin/home-workspace.tsx", import.meta.url), "utf8");

  assert.match(picker, /compressVideoFile/);
  assert.match(picker, /formatUploadProgressLabel/);
  assert.match(picker, /视频上传压缩模式/);
  assert.match(library, /上传视频（Web 压缩）/);
  assert.match(library, /上传首页背景（静音压缩）/);
  assert.match(library, /上传原画视频（不压缩）/);
  assert.match(home, /videoPreset="hero"/);
});

test("mediabunny is strictly dynamically imported in lib/compress-video.ts and never imported by public routes", () => {
  const compressSource = readFileSync(new URL("../lib/compress-video.ts", import.meta.url), "utf8");
  assert.match(compressSource, /await import\("mediabunny"\)/);
  assert.doesNotMatch(compressSource, /^import\s+(?!type\b).*from\s+["']mediabunny["']/m);
  assert.match(
    compressSource,
    /new mb\.Quality\(\{\s*bitrate:\s*spec\.videoBitrate\s*\}\)/,
    "mediabunny Quality(number) treats bare numbers as qualitative 0..1 level and yields bitrate: Infinity; must pass { bitrate }",
  );
  assert.match(
    compressSource,
    /new mb\.Quality\(\{\s*bitrate:\s*spec\.audioBitrate\s*\?\?\s*192_000\s*\}\)/,
  );

  const root = path.resolve(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  const publicDirs = [path.join(root, "app"), path.join(root, "components")];
  const offenders: string[] = [];

  function walk(dir: string) {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (entry === "(admin)" || entry === "admin") continue;
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry)) {
        const content = readFileSync(full, "utf8");
        if (/mediabunny|compress-video/.test(content)) {
          offenders.push(path.relative(root, full));
        }
      }
    }
  }

  for (const dir of publicDirs) walk(dir);
  assert.deepEqual(offenders, [], `Public files must not import mediabunny/compress-video: ${offenders.join(", ")}`);
});
