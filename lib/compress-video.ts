export type VideoCompressionPreset = "hero" | "standard" | "original";

export type VideoCompressionSpec = {
  preset: VideoCompressionPreset;
  label: string;
  shortLabel: string;
  description: string;
  maxDimension: number;
  maxFrameRate: number;
  videoBitrate: number;
  audioBitrate?: number;
  discardAudio: boolean;
};

export const VIDEO_COMPRESSION_PRESETS: Record<VideoCompressionPreset, VideoCompressionSpec> = {
  hero: {
    preset: "hero",
    label: "首页背景优化（静音）",
    shortLabel: "背景压缩",
    description: "≤1080p · ≤30fps · 约 2.5 Mbps · 自动静音 + 秒播优化",
    maxDimension: 1920,
    maxFrameRate: 30,
    videoBitrate: 2_500_000,
    discardAudio: true,
  },
  standard: {
    preset: "standard",
    label: "Web 压缩（保留音频）",
    shortLabel: "Web 压缩",
    description: "≤1080p · 约 5 Mbps · 保留音频 + 秒播优化",
    maxDimension: 1920,
    maxFrameRate: 60,
    videoBitrate: 5_000_000,
    audioBitrate: 192_000,
    discardAudio: false,
  },
  original: {
    preset: "original",
    label: "原画直传（不压缩）",
    shortLabel: "原画直传",
    description: "跳过浏览器压缩，直接上传原始文件",
    maxDimension: 0,
    maxFrameRate: 0,
    videoBitrate: 0,
    discardAudio: false,
  },
};

export type VideoCompressionFallbackReason =
  | "original-preset"
  | "unsupported-browser"
  | "already-small"
  | "no-video-track"
  | "audio-unsupported"
  | "invalid-conversion"
  | "not-smaller"
  | "error";

export type VideoCompressionResult = {
  file: File;
  compressed: boolean;
  preset: VideoCompressionPreset;
  originalBytes: number;
  finalBytes: number;
  reason?: VideoCompressionFallbackReason;
};

const SKIP_STANDARD_BYTES = 1 * 1024 * 1024;

function toEvenDimension(value: number): number {
  const rounded = Math.round(value);
  const even = rounded % 2 === 0 ? rounded : rounded - 1;
  return Math.max(2, even);
}

/**
 * Computes H.264-safe even target dimensions capped at maxDimension.
 * Returns null if the source is already within bounds and even.
 */
export function computeCompressedVideoDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(maxDimension) ||
    maxDimension <= 0
  ) {
    return null;
  }

  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    if (width % 2 === 0 && height % 2 === 0) return null;
    return {
      width: toEvenDimension(width),
      height: toEvenDimension(height),
    };
  }

  const scale = maxDimension / longest;
  return {
    width: toEvenDimension(width * scale),
    height: toEvenDimension(height * scale),
  };
}

/**
 * Only caps frame rate when source exceeds maxFps by >1.5fps, so 24fps/25fps
 * motion-design exports are never converted to 30fps.
 */
export function shouldCapFrameRate(sourceFps: number, maxFps: number): number | undefined {
  if (!Number.isFinite(sourceFps) || sourceFps <= 0 || !Number.isFinite(maxFps) || maxFps <= 0) {
    return undefined;
  }
  return sourceFps > maxFps + 1.5 ? maxFps : undefined;
}

export function isWebCodecsVideoCompressionSupported(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof globalThis.VideoEncoder !== "undefined" &&
    typeof globalThis.VideoDecoder !== "undefined"
  );
}

export function shouldUseCompressedVideo(originalBytes: number, compressedBytes: number): boolean {
  return compressedBytes > 0 && compressedBytes < originalBytes;
}

export function formatFileSizeMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0.0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildCompressionSummary(result: VideoCompressionResult): string | null {
  if (!result.compressed || result.originalBytes <= 0) return null;
  const savedPct = Math.max(
    1,
    Math.round(((result.originalBytes - result.finalBytes) / result.originalBytes) * 100),
  );
  return `已压缩 ${formatFileSizeMB(result.originalBytes)} → ${formatFileSizeMB(result.finalBytes)}（节省 ${savedPct}%）`;
}

export function describeCompressionStatus(result: VideoCompressionResult): string {
  const summary = buildCompressionSummary(result);
  if (summary) return summary;
  const sizeLabel = formatFileSizeMB(result.finalBytes);
  switch (result.reason) {
    case "original-preset":
      return `原画直传 · ${sizeLabel}`;
    case "already-small":
      return `文件已足够小，直接上传 · ${sizeLabel}`;
    case "not-smaller":
      return `原视频已充分压缩，保留原文件 · ${sizeLabel}`;
    case "unsupported-browser":
      return `当前浏览器不支持硬件压缩，使用原文件 · ${sizeLabel}`;
    case "audio-unsupported":
      return `当前浏览器不支持该音轨重编码，保留原文件 · ${sizeLabel}`;
    default:
      return `编码不兼容，已回退原文件 · ${sizeLabel}`;
  }
}

function replaceExtensionWithMp4(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "") || "video";
  return `${base}.mp4`;
}

function createAbortError(): Error {
  return new Error("上传已取消");
}

export async function compressVideoFile(
  file: File,
  options: {
    preset?: VideoCompressionPreset;
    onProgress?: (percentage: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<VideoCompressionResult> {
  if (options.signal?.aborted) {
    throw createAbortError();
  }

  const preset = options.preset ?? "standard";
  const spec = VIDEO_COMPRESSION_PRESETS[preset];
  const fallback = (reason: VideoCompressionFallbackReason): VideoCompressionResult => ({
    file,
    compressed: false,
    preset,
    originalBytes: file.size,
    finalBytes: file.size,
    reason,
  });

  if (preset === "original") {
    return fallback("original-preset");
  }

  if (!isWebCodecsVideoCompressionSupported()) {
    return fallback("unsupported-browser");
  }

  if (preset === "standard" && file.size < SKIP_STANDARD_BYTES && file.type === "video/mp4") {
    return fallback("already-small");
  }

  let input: import("mediabunny").Input | null = null;
  let conversion: import("mediabunny").Conversion | null = null;
  const onAbort = () => {
    void conversion?.cancel();
  };
  options.signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const mb = await import("mediabunny");
    input = new mb.Input({
      formats: mb.ALL_FORMATS,
      source: new mb.BlobSource(file),
    });

    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) {
      return fallback("no-video-track");
    }

    const [displayWidth, displayHeight, stats, audioTrack] = await Promise.all([
      videoTrack.getDisplayWidth(),
      videoTrack.getDisplayHeight(),
      videoTrack.computePacketStats(120).catch(() => null),
      input.getPrimaryAudioTrack().catch(() => null),
    ]);

    if (options.signal?.aborted) {
      throw createAbortError();
    }

    const targetDims = computeCompressedVideoDimensions(
      displayWidth,
      displayHeight,
      spec.maxDimension,
    );
    const targetFps = stats
      ? shouldCapFrameRate(stats.averagePacketRate, spec.maxFrameRate)
      : undefined;

    const target = new mb.BufferTarget();
    const output = new mb.Output({
      format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
      target,
    });

    const videoOptions: import("mediabunny").ConversionVideoOptions = {
      codec: "avc",
      quality: new mb.Quality({ bitrate: spec.videoBitrate }),
      keyFrameInterval: 3,
      forceTranscode: true,
      ...(targetDims ? { width: targetDims.width, height: targetDims.height } : {}),
      ...(targetFps ? { frameRate: targetFps } : {}),
    };

    const audioOptions: import("mediabunny").ConversionAudioOptions = spec.discardAudio
      ? { discard: true }
      : {
          codec: "aac",
          quality: new mb.Quality({ bitrate: spec.audioBitrate ?? 192_000 }),
        };

    conversion = await mb.Conversion.init({
      input,
      output,
      tracks: "primary",
      showWarnings: false,
      video: videoOptions,
      audio: audioOptions,
    });

    // Guard against silently dropping audio when user asked to preserve it
    if (!spec.discardAudio && audioTrack) {
      const audioUnexpectedlyDropped = conversion.discardedTracks.some(
        (entry) => entry.track.isAudioTrack() && entry.reason !== "discarded_by_user",
      );
      if (audioUnexpectedlyDropped) {
        return fallback("audio-unsupported");
      }
    }

    if (!conversion.isValid) {
      return fallback("invalid-conversion");
    }

    options.onProgress?.(0);
    conversion.onProgress = (progress) => {
      options.onProgress?.(Math.min(99, Math.max(0, Math.round(progress * 100))));
    };

    await conversion.execute();
    options.onProgress?.(100);

    const buffer = target.buffer;
    if (!buffer || !shouldUseCompressedVideo(file.size, buffer.byteLength)) {
      return fallback("not-smaller");
    }

    const compressedFile = new File([buffer], replaceExtensionWithMp4(file.name), {
      type: "video/mp4",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      compressed: true,
      preset,
      originalBytes: file.size,
      finalBytes: compressedFile.size,
    };
  } catch (error) {
    if (options.signal?.aborted) {
      throw createAbortError();
    }
    console.warn("[compressVideoFile] Falling back to original upload:", error);
    return fallback("error");
  } finally {
    options.signal?.removeEventListener("abort", onAbort);
    input?.dispose();
  }
}
