"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import {
  Camera,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Pause,
  Play,
  Save,
  Undo2,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatus } from "@/components/admin/admin-status";
import {
  useAdminWorkbench,
  type HeroSettingsValue,
} from "@/components/admin/admin-workbench-context";
import { MediaField } from "@/components/admin/media-field";
import { uploadMediaFile } from "@/components/admin/media-picker";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toast";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "@/lib/admin-settings";
import { siteConfig } from "@/lib/config";
import {
  computePosterFrameSize,
  DEFAULT_HERO_POSTER_URL,
  formatStageTimecode,
} from "@/lib/hero";

function canvasToPosterBlob(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === "image/webp") {
          resolve({ blob: webpBlob, ext: "webp" });
          return;
        }
        canvas.toBlob(
          (jpegBlob) => {
            if (jpegBlob) {
              resolve({ blob: jpegBlob, ext: "jpg" });
            } else {
              reject(new Error("浏览器未能导出视频帧，请重试"));
            }
          },
          "image/jpeg",
          0.88,
        );
      },
      "image/webp",
      0.86,
    );
  });
}

export function HomeWorkspace() {
  const { hero, setHero, works, posts, setViewDirty, refreshMediaInventory } = useAdminWorkbench();
  const { error: toastError, success: toastSuccess } = useToast();

  const [state, dispatch] = useReducer(
    reduceSaveableSettingState<HeroSettingsValue>,
    hero,
    createSaveableSettingState,
  );
  const isDirty = isSaveableSettingDirty(state);
  const saving = state.status === "saving";
  const value = state.draft;

  const stageVideoRef = useRef<HTMLVideoElement>(null);
  const [showHudOverlay, setShowHudOverlay] = useState(true);
  const [stagePlaying, setStagePlaying] = useState(true);
  const [stageCurrentTime, setStageCurrentTime] = useState(0);
  const [stageDuration, setStageDuration] = useState(0);
  const [corsBlockedForUrl, setCorsBlockedForUrl] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [captureProgress, setCaptureProgress] = useState(0);

  useEffect(() => {
    setViewDirty(isDirty);
    return () => setViewDirty(false);
  }, [isDirty, setViewDirty]);

  const previewPoster = value.posterUrl.trim() || DEFAULT_HERO_POSTER_URL;
  const previewVideo = value.videoUrl.trim();
  const corsBlocked = Boolean(previewVideo) && corsBlockedForUrl === previewVideo;
  const latestPosts = posts.filter((p) => p.published).slice(0, 2);

  function toggleStagePlayback() {
    const video = stageVideoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }

  function seekStage(nextTime: number) {
    const video = stageVideoRef.current;
    if (!video || !Number.isFinite(nextTime)) return;
    video.currentTime = nextTime;
    setStageCurrentTime(nextTime);
  }

  async function captureCurrentFrame() {
    if (!previewVideo || capturing || saving) return;
    if (corsBlocked) {
      toastError("当前视频源未开启跨域访问（CORS），无法直接截帧，请先上传至 R2 媒体库或手动上传封面图");
      return;
    }

    const video = stageVideoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      toastError("视频帧尚未加载完成，请稍候片刻再截取");
      return;
    }

    const targetSize = computePosterFrameSize(video.videoWidth, video.videoHeight, 1600);
    if (!targetSize) {
      toastError("无法读取当前视频画面尺寸");
      return;
    }

    setCapturing(true);
    setCaptureProgress(0);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = targetSize.width;
      canvas.height = targetSize.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("当前浏览器不支持画布截帧");
      }

      ctx.drawImage(video, 0, 0, targetSize.width, targetSize.height);

      let exported: { blob: Blob; ext: "webp" | "jpg" };
      try {
        exported = await canvasToPosterBlob(canvas);
      } catch (err) {
        if (err instanceof DOMException && err.name === "SecurityError") {
          setCorsBlockedForUrl(previewVideo);
          throw new Error("当前视频源未开启跨域访问（CORS），无法直接截帧，请先上传至 R2 媒体库");
        }
        throw err;
      }

      const mimeType = exported.ext === "webp" ? "image/webp" : "image/jpeg";
      const file = new File([exported.blob], `hero-poster-${Date.now()}.${exported.ext}`, {
        type: mimeType,
        lastModified: Date.now(),
      });

      const uploadedUrl = await uploadMediaFile(file, "image", undefined, setCaptureProgress);
      dispatch({ type: "change", value: { ...value, posterUrl: uploadedUrl } });
      void refreshMediaInventory({ silent: true });
      toastSuccess("已截取当前帧并设为首屏底图，点击「保存首页设置」即可生效");
    } catch (error) {
      const message = error instanceof Error ? error.message : "截帧上传失败，请重试";
      toastError(message);
    } finally {
      setCapturing(false);
      setCaptureProgress(0);
    }
  }

  async function saveHero() {
    dispatch({ type: "save-start" });
    try {
      const response = await fetch("/api/hero", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blobUrl: value.videoUrl,
          posterUrl: value.posterUrl,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "保存失败，请重试");
      dispatch({ type: "save-success" });
      setHero(value);
      toastSuccess("首页视觉已保存并同步");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败，请重试";
      dispatch({ type: "save-error", message });
      toastError(message);
    }
  }

  const captureButtonLabel = capturing
    ? captureProgress > 0
      ? `上传底图 ${captureProgress}%`
      : "正在截帧…"
    : "截取当前帧为底图";

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="HOME"
        subtitle="首页视觉"
        description="管理锁屏 HUD 首页的背景循环影片与封面底图，可在上方大屏预览中拖动进度条并一键截帧作为首屏底图。"
        actions={(
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-admin-line-strong bg-admin-raised px-2.5 text-[13px] text-admin-fg transition-colors hover:bg-admin-selected"
            >
              <ExternalLink aria-hidden="true" className="size-3.5" />
              <span>打开首页</span>
            </a>
            {isDirty ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={saving || capturing}
                onClick={() => dispatch({ type: "change", value: { ...state.saved } })}
              >
                <Undo2 aria-hidden="true" />
                撤销
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant={isDirty ? "default" : "outline"}
              disabled={saving || capturing || !isDirty}
              onClick={() => void saveHero()}
            >
              {saving ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {saving ? "保存中…" : "保存首页设置"}
            </Button>
          </div>
        )}
      />

      {/* Top: Enlarged 16:9 Cinema Stage Monitor + Frame Scrubber */}
      <section className="admin-surface min-w-0 space-y-3.5 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-medium text-admin-fg">实时首页 HUD 氛围预览</h2>
            <span className="font-admin-mono text-[11px] text-admin-fg-3">16 : 9 · STAGE</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowHudOverlay((prev) => !prev)}
            >
              {showHudOverlay ? (
                <EyeOff aria-hidden="true" className="size-3.5" />
              ) : (
                <Eye aria-hidden="true" className="size-3.5" />
              )}
              {showHudOverlay ? "隐藏 HUD 叠层" : "显示 HUD 叠层"}
            </Button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[min(100%,calc(62vh*16/9))] space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-[#080809] text-white select-none">
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${JSON.stringify(previewPoster)})` }}
            />
            {previewVideo ? (
              <video
                ref={stageVideoRef}
                key={`${previewVideo}-${corsBlocked ? "nocors" : "cors"}`}
                src={previewVideo}
                poster={previewPoster}
                crossOrigin={corsBlocked ? undefined : "anonymous"}
                autoPlay
                loop
                muted
                playsInline
                onClick={toggleStagePlayback}
                onPlay={() => setStagePlaying(true)}
                onPause={() => setStagePlaying(false)}
                onLoadedMetadata={(event) => {
                  const vid = event.currentTarget;
                  setStageDuration(Number.isFinite(vid.duration) ? vid.duration : 0);
                  setStageCurrentTime(vid.currentTime || 0);
                }}
                onTimeUpdate={(event) => {
                  setStageCurrentTime(event.currentTarget.currentTime);
                }}
                onError={() => {
                  if (!corsBlocked && previewVideo) {
                    setCorsBlockedForUrl(previewVideo);
                  }
                }}
                className="absolute inset-0 size-full cursor-pointer object-cover"
              />
            ) : null}

            {showHudOverlay ? (
              <>
                {/* Real homepage scrims */}
                <div className="pointer-events-none absolute inset-0 bg-black/42 backdrop-blur-[1px]" />
                <div className="pointer-events-none absolute inset-0 bg-linear-to-tr from-black/70 via-black/10 to-black/30" />

                {/* Corner HUD frame brackets */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-4 border-white/30">
                  <span className="absolute top-0 left-0 size-4 border-t border-l border-inherit" />
                  <span className="absolute top-0 right-0 size-4 border-t border-r border-inherit" />
                  <span className="absolute bottom-0 left-0 size-4 border-b border-l border-inherit" />
                  <span className="absolute right-0 bottom-0 size-4 border-r border-b border-inherit" />
                </div>

                {/* Bottom HUD overlay preview */}
                <div className="pointer-events-none absolute inset-x-8 bottom-7 flex items-end justify-between gap-6">
                  <div className="space-y-3">
                    <p
                      className="text-3xl leading-none font-normal tracking-[-0.03em] drop-shadow sm:text-4xl lg:text-5xl"
                      style={{ fontFamily: "var(--font-montserrat)" }}
                    >
                      {siteConfig.name}
                    </p>
                    <div className="flex items-center gap-2.5 font-admin-mono text-[11px] tracking-[0.16em]">
                      <span className="bg-white px-4 py-2 font-semibold text-black">
                        WORKS · {String(works.length).padStart(2, "0")}
                      </span>
                      <span className="border border-white/25 bg-black/55 px-4 py-2 text-white/90">
                        REEL
                      </span>
                    </div>
                  </div>

                  <div className="hidden w-64 space-y-2 border border-white/15 bg-black/65 p-3.5 backdrop-blur-md sm:block">
                    <p className="font-admin-mono text-[10px] tracking-[0.2em] text-white/45">
                      NEWS FEED
                    </p>
                    {latestPosts.length > 0 ? (
                      latestPosts.map((post) => (
                        <p key={post.id} className="truncate text-xs text-white/85">
                          {post.title?.trim() || post.body}
                        </p>
                      ))
                    ) : (
                      <p className="text-xs text-white/45">暂无公开动态</p>
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </div>

          {/* Studio Transport & Frame Capture Bar */}
          {previewVideo ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-admin-line bg-admin-panel px-3.5 py-2.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={stagePlaying ? "暂停预览视频" : "播放预览视频"}
                onClick={toggleStagePlayback}
                className="h-8 w-8 shrink-0 px-0"
              >
                {stagePlaying ? (
                  <Pause aria-hidden="true" className="size-3.5" />
                ) : (
                  <Play aria-hidden="true" className="size-3.5" />
                )}
              </Button>

              <span className="shrink-0 font-admin-mono text-xs tabular-nums text-admin-fg-2">
                {formatStageTimecode(stageCurrentTime)}
                <span className="text-admin-fg-3"> / {formatStageTimecode(stageDuration)}</span>
              </span>

              <input
                type="range"
                aria-label="拖动预览视频进度以选择截帧画面"
                min={0}
                max={stageDuration > 0 ? stageDuration : 0}
                step={0.05}
                value={Math.min(stageCurrentTime, stageDuration || 0)}
                disabled={stageDuration <= 0}
                onChange={(event) => seekStage(Number(event.target.value))}
                className="h-1.5 min-w-[10rem] flex-1 cursor-pointer accent-admin-accent disabled:cursor-not-allowed disabled:opacity-40"
              />

              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={capturing || saving || corsBlocked}
                onClick={() => void captureCurrentFrame()}
              >
                {capturing ? (
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                ) : (
                  <Camera aria-hidden="true" className="size-3.5" />
                )}
                <span>{captureButtonLabel}</span>
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Bottom: Media Configuration (2-column balanced layout) */}
      <section className="admin-surface min-w-0 space-y-4 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-admin-line pb-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-medium text-admin-fg">背景媒体配置</h2>
            <span className="hidden text-xs text-admin-fg-3 sm:inline">
              · 如需修改首页右侧最新作品与动态，请直接在「作品」或「动态」板块维护
            </span>
          </div>
          <div aria-live="polite">
            {saving ? (
              <AdminStatus tone="saving">保存中…</AdminStatus>
            ) : state.status === "error" ? (
              <AdminStatus tone="error">{state.error}</AdminStatus>
            ) : isDirty ? (
              <AdminStatus tone="dirty">有未保存更改</AdminStatus>
            ) : state.status === "saved" ? (
              <AdminStatus tone="saved">已保存</AdminStatus>
            ) : (
              <AdminStatus tone="ordinary">已同步</AdminStatus>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-admin-line bg-admin-raised px-3.5 py-2.5 text-xs leading-relaxed text-admin-fg-2">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-admin-accent" />
          <p>
            首页背景需要<strong>静音、无黑边、自动无缝循环播放</strong>，仅支持 R2 媒体库中的直链
            MP4 / WebM 文件（B 站 / YouTube 嵌入链接请放在「作品 → Showreel」中）。
          </p>
        </div>

        <div className="grid min-w-0 gap-5 lg:grid-cols-2">
          <MediaField
            id="hero-video"
            label="Hero 背景视频"
            kind="video"
            accept="video/mp4,video/webm"
            videoPreset="hero"
            size="large"
            value={value.videoUrl}
            disabled={saving || capturing}
            previewPoster={previewPoster}
            onChange={(videoUrl) => {
              setStageCurrentTime(0);
              setStageDuration(0);
              dispatch({ type: "change", value: { ...value, videoUrl } });
            }}
          />

          <MediaField
            id="hero-poster"
            label="首屏加载底图（Poster）"
            kind="image"
            optional
            size="large"
            value={value.posterUrl}
            disabled={saving || capturing}
            description={
              !value.posterUrl ? (
                <span className="text-xs text-admin-fg-3">
                  留空时自动使用内置高优预加载封面 {DEFAULT_HERO_POSTER_URL}
                </span>
              ) : undefined
            }
            actions={
              previewVideo ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={saving || capturing || corsBlocked}
                  onClick={() => void captureCurrentFrame()}
                >
                  {capturing ? (
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  ) : (
                    <Camera aria-hidden="true" className="size-3.5" />
                  )}
                  <span>{capturing ? captureButtonLabel : "从当前视频截帧"}</span>
                </Button>
              ) : null
            }
            onChange={(posterUrl) => dispatch({ type: "change", value: { ...value, posterUrl } })}
          />
        </div>
      </section>
    </div>
  );
}
