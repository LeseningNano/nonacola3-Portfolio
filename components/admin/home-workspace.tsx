"use client";

import { useEffect, useReducer } from "react";
import { ExternalLink, Info, Loader2, Save, Undo2 } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatus } from "@/components/admin/admin-status";
import {
  useAdminWorkbench,
  type HeroSettingsValue,
} from "@/components/admin/admin-workbench-context";
import { MediaField } from "@/components/admin/media-field";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toast";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "@/lib/admin-settings";
import { siteConfig } from "@/lib/config";
import { DEFAULT_HERO_POSTER_URL } from "@/lib/hero";

export function HomeWorkspace() {
  const { hero, setHero, works, posts, setViewDirty } = useAdminWorkbench();
  const { error: toastError, success: toastSuccess } = useToast();

  const [state, dispatch] = useReducer(
    reduceSaveableSettingState<HeroSettingsValue>,
    hero,
    createSaveableSettingState,
  );
  const isDirty = isSaveableSettingDirty(state);
  const saving = state.status === "saving";
  const value = state.draft;

  useEffect(() => {
    setViewDirty(isDirty);
    return () => setViewDirty(false);
  }, [isDirty, setViewDirty]);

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

  const previewPoster = value.posterUrl.trim() || DEFAULT_HERO_POSTER_URL;
  const previewVideo = value.videoUrl.trim();
  const latestPosts = posts.filter((p) => p.published).slice(0, 2);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="HOME"
        subtitle="首页视觉"
        description="管理锁屏 HUD 首页的背景循环影片与封面底图，右侧实时模拟前台氛围与可读性。"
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
                disabled={saving}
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
              disabled={saving || !isDirty}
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

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-12">
        {/* Left: Controls */}
        <section className="admin-surface min-w-0 space-y-5 rounded-xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-admin-line pb-3">
            <h2 className="text-sm font-medium text-admin-fg">背景媒体配置</h2>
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

          <MediaField
            id="hero-video"
            label="Hero 背景视频"
            kind="video"
            accept="video/mp4,video/webm"
            size="large"
            value={value.videoUrl}
            disabled={saving}
            previewPoster={previewPoster}
            onChange={(videoUrl) => dispatch({ type: "change", value: { ...value, videoUrl } })}
          />

          <MediaField
            id="hero-poster"
            label="首屏加载底图（Poster）"
            kind="image"
            optional
            size="large"
            value={value.posterUrl}
            disabled={saving}
            description={
              !value.posterUrl ? (
                <span className="text-xs text-admin-fg-3">
                  留空时自动使用内置高优预加载封面 {DEFAULT_HERO_POSTER_URL}
                </span>
              ) : undefined
            }
            onChange={(posterUrl) => dispatch({ type: "change", value: { ...value, posterUrl } })}
          />
        </section>

        {/* Right: Live 16:9 Mini HUD Stage Preview */}
        <section className="admin-surface min-w-0 space-y-3 rounded-xl p-5 lg:sticky lg:top-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-admin-fg">实时首页 HUD 氛围预览</h2>
            <span className="font-admin-mono text-[11px] text-admin-fg-3">16 : 9 · STAGE</span>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-[#080809] text-white select-none">
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${JSON.stringify(previewPoster)})` }}
            />
            {previewVideo ? (
              <video
                key={previewVideo}
                src={previewVideo}
                poster={previewPoster}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 size-full object-cover"
              />
            ) : null}
            {/* Real homepage scrims */}
            <div className="absolute inset-0 bg-black/42 backdrop-blur-[1px]" />
            <div className="absolute inset-0 bg-linear-to-tr from-black/70 via-black/10 to-black/30" />

            {/* Corner HUD frame brackets */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-3 border-white/30">
              <span className="absolute top-0 left-0 size-3 border-t border-l border-inherit" />
              <span className="absolute top-0 right-0 size-3 border-t border-r border-inherit" />
              <span className="absolute bottom-0 left-0 size-3 border-b border-l border-inherit" />
              <span className="absolute right-0 bottom-0 size-3 border-r border-b border-inherit" />
            </div>

            {/* Bottom HUD overlay preview */}
            <div className="absolute inset-x-6 bottom-5 flex items-end justify-between gap-4">
              <div className="space-y-2.5">
                <p
                  className="text-2xl leading-none font-normal tracking-[-0.03em] drop-shadow sm:text-3xl"
                  style={{ fontFamily: "var(--font-montserrat)" }}
                >
                  {siteConfig.name}
                </p>
                <div className="flex items-center gap-2 font-admin-mono text-[10px] tracking-[0.16em]">
                  <span className="bg-white px-3 py-1.5 font-semibold text-black">
                    WORKS · {String(works.length).padStart(2, "0")}
                  </span>
                  <span className="border border-white/25 bg-black/55 px-3 py-1.5 text-white/90">
                    REEL
                  </span>
                </div>
              </div>

              <div className="hidden w-52 space-y-1.5 border border-white/15 bg-black/65 p-2.5 backdrop-blur-md sm:block">
                <p className="font-admin-mono text-[9px] tracking-[0.2em] text-white/45">
                  NEWS FEED
                </p>
                {latestPosts.length > 0 ? (
                  latestPosts.map((post) => (
                    <p key={post.id} className="truncate text-[10px] text-white/80">
                      {post.title?.trim() || post.body}
                    </p>
                  ))
                ) : (
                  <p className="text-[10px] text-white/45">暂无公开动态</p>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-admin-fg-3">
            提示：如需修改首页右侧最新作品和动态，请直接在「作品」或「动态」板块维护；顶部公告横幅位于「动态」板块上方。
          </p>
        </section>
      </div>
    </div>
  );
}
