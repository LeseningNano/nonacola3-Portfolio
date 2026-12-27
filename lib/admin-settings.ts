import { normalizeSiteNoticeHref, type SiteNoticeValue } from "@/lib/site-notice";
import { describeMediaSource } from "@/lib/admin-media-source";
import { settingsLimits } from "@/lib/editor-validation";
import { DEFAULT_HERO_POSTER_URL, resolveHeroMedia } from "@/lib/hero";
import { resolveShowreel } from "@/lib/showreel";

// The dashboard and the write APIs must compare the same values, including
// default posters and empty settings that have no database row yet.
export function resolveHeroSettings(row: Parameters<typeof resolveHeroMedia>[0]) {
  const value = resolveHeroMedia(row);
  return { videoUrl: value?.blobUrl ?? "", posterUrl: value?.posterUrl ?? DEFAULT_HERO_POSTER_URL };
}

export function resolveShowreelSettings(row: Parameters<typeof resolveShowreel>[0]) {
  const { showreelUrl, ...settings } = resolveShowreel(row);
  return { url: showreelUrl, ...settings };
}

export function validateHeroDraft({ videoUrl, posterUrl }: { videoUrl: string; posterUrl: string }) {
  const errors: { videoUrl?: string; posterUrl?: string } = {};
  const url = videoUrl.trim();
  const source = describeMediaSource(url);
  if (!url) errors.videoUrl = "请选择首页背景视频或填写视频地址";
  else if (url.length > settingsLimits.mediaUrl) errors.videoUrl = `视频地址最多 ${settingsLimits.mediaUrl} 个字符`;
  else if (source.kind === "bilibili" || source.kind === "youtube" || !/\.(mp4|webm)(?:[?#]|$)/i.test(url)) {
    errors.videoUrl = "首页背景需要 MP4 或 WebM 视频直链，嵌入链接请放在 Showreel。";
  }
  if (posterUrl.trim().length > settingsLimits.mediaUrl) errors.posterUrl = `封面地址最多 ${settingsLimits.mediaUrl} 个字符`;
  return errors;
}

export function validateShowreelDraft(draft: { url: string; videoType: "upload" | "url"; posterUrl: string }) {
  const errors: { url?: string; posterUrl?: string } = {};
  const url = draft.url.trim();
  const kind = describeMediaSource(url).kind;
  if (url.length > settingsLimits.mediaUrl) errors.url = `视频地址最多 ${settingsLimits.mediaUrl} 个字符`;
  else if (draft.videoType === "upload" && (kind === "bilibili" || kind === "youtube")) {
    errors.url = "这是视频平台链接，请切换到「嵌入链接」。";
  }
  if (draft.posterUrl.trim().length > settingsLimits.mediaUrl) {
    errors.posterUrl = `封面地址最多 ${settingsLimits.mediaUrl} 个字符`;
  }
  return errors;
}

export function validateNoticeDraft(draft: SiteNoticeValue) {
  const errors: { text?: string; href?: string } = {};
  if (draft.enabled && !draft.text.trim()) errors.text = "开启公告前，请填写公告内容";
  else if (draft.text.trim().length > settingsLimits.notice) errors.text = `公告最多 ${settingsLimits.notice} 个字符`;
  if (draft.href.trim().length > settingsLimits.noticeHref) errors.href = `公告链接最多 ${settingsLimits.noticeHref} 个字符`;
  else if (normalizeSiteNoticeHref(draft.href) === null) {
    errors.href = "请输入以 / 开头的站内路径，或完整的 http://、https:// 链接";
  }
  return errors;
}

export type SaveableSettingState<T> = {
  saved: T;
  draft: T;
  status: "clean" | "dirty" | "saving" | "saved" | "error";
  error: string | null;
};

export type SaveableSettingEvent<T> =
  | { type: "change"; value: T }
  | { type: "revert-field"; field: keyof T }
  | { type: "merge"; saved: T; draft: T }
  | { type: "save-start" }
  | { type: "save-success"; value?: T }
  | { type: "save-error"; message: string };

function sameValue<T>(a: T, b: T) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function createSaveableSettingState<T>(value: T): SaveableSettingState<T> {
  return { saved: value, draft: value, status: "clean", error: null };
}

export function isSaveableSettingDirty<T>(state: SaveableSettingState<T>): boolean {
  return !sameValue(state.saved, state.draft);
}

export function reduceSaveableSettingState<T>(
  state: SaveableSettingState<T>,
  event: SaveableSettingEvent<T>,
): SaveableSettingState<T> {
  switch (event.type) {
    case "change":
      if (state.status === "saving") return state;
      return { ...state, draft: event.value, status: sameValue(event.value, state.saved) ? "clean" : "dirty", error: null };
    case "revert-field": {
      if (state.status === "saving") return state;
      // 只把一个素材槽恢复为已保存值，其余草稿保留
      const draft = { ...state.draft, [event.field]: state.saved[event.field] } as T;
      return { ...state, draft, status: sameValue(draft, state.saved) ? "clean" : "dirty", error: null };
    }
    case "merge":
      return {
        saved: event.saved, draft: event.draft, error: null,
        status: sameValue(event.saved, event.draft) ? "clean" : "dirty",
      };
    case "save-start":
      return { ...state, status: "saving", error: null };
    case "save-success": {
      const saved = event.value ?? state.draft;
      return { saved, draft: saved, status: "saved", error: null };
    }
    case "save-error":
      return { ...state, status: "error", error: event.message };
  }
}
