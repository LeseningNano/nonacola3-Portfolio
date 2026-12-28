"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Loader2, RefreshCw, Sparkles, Upload, X } from "lucide-react";
import { AdminSearch } from "@/components/admin/admin-search";
import { MediaThumbnail } from "@/components/admin/media-thumbnail";
import { useOptionalAdminWorkbench } from "@/components/admin/admin-workbench-context";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MediaFile } from "@/lib/admin-media";
import { mediaFileName } from "@/lib/admin-media-source";
import {
  buildCompressionSummary,
  compressVideoFile,
  describeCompressionStatus,
  formatFileSizeMB,
  VIDEO_COMPRESSION_PRESETS,
  type VideoCompressionPreset,
  type VideoCompressionResult,
} from "@/lib/compress-video";
import { prepareMediaUploadFile } from "@/lib/optimize-thumbnail";
import { cn } from "@/lib/utils";

export type BlobFile = Pick<MediaFile, "url" | "pathname" | "size" | "sizeMB" | "references">;
type MediaKind = "image" | "video";
export type UploadMediaPhase = "compressing" | "uploading";

export type UploadMediaOptions = {
  videoPreset?: VideoCompressionPreset;
  signal?: AbortSignal;
  onPhaseChange?: (phase: UploadMediaPhase) => void;
  onCompressionComplete?: (result: VideoCompressionResult) => void;
  onTransferProgress?: (loadedBytes: number, totalBytes: number) => void;
};

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif)$/i;
const VIDEO_EXTENSIONS = /\.(mp4|webm|mov|avi|m4v|ogv)$/i;
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MIME_TYPE_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".avi": "video/x-msvideo",
  ".m4v": "video/x-m4v",
  ".ogv": "video/ogg",
};

const VIDEO_PRESET_ORDER: VideoCompressionPreset[] = ["hero", "standard", "original"];

function matchesKind(file: BlobFile, kind: MediaKind) {
  const pathname = file.pathname.split(/[?#]/, 1)[0] ?? "";
  return (kind === "image" ? IMAGE_EXTENSIONS : VIDEO_EXTENSIONS).test(pathname);
}

function matchesAcceptedType(file: BlobFile, acceptedTypes?: string) {
  if (!acceptedTypes) return true;

  const pathname = file.pathname.split(/[?#]/, 1)[0] ?? "";
  const extension = pathname.match(/\.[^.]+$/)?.[0]?.toLowerCase();
  const mimeType = extension ? MIME_TYPE_BY_EXTENSION[extension] : undefined;

  return acceptedTypes.split(",").some((acceptedType) => {
    const type = acceptedType.trim().toLowerCase();
    if (!type) return false;
    if (type.startsWith(".")) return type === extension;
    if (type.endsWith("/*")) return mimeType?.startsWith(type.slice(0, -1)) ?? false;
    return type === mimeType;
  });
}

export function filterMediaPickerFiles(files: BlobFile[], kind: MediaKind, acceptedTypes?: string, query = "") {
  const term = query.trim().toLowerCase();
  return files.filter((file) => matchesKind(file, kind) && matchesAcceptedType(file, acceptedTypes)
    && (!term || file.pathname.toLowerCase().includes(term) || mediaFileName(file.pathname).toLowerCase().includes(term)));
}

function defaultAccept(kind: MediaKind, accept?: string) {
  return accept ?? (kind === "image" ? IMAGE_MIME_TYPES.join(",") : "video/*");
}

function putFileWithProgress(
  uploadUrl: string,
  file: File,
  headers: Record<string, string>,
  onProgress: (percentage: number) => void,
  onTransferProgress?: (loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("上传已取消"));
      return;
    }

    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const cleanup = () => signal?.removeEventListener("abort", onAbort);

    xhr.open("PUT", uploadUrl);
    for (const [header, value] of Object.entries(headers)) {
      xhr.setRequestHeader(header, value);
    }
    xhr.upload.onprogress = (event) => {
      const total = event.lengthComputable && event.total > 0 ? event.total : file.size;
      onTransferProgress?.(Math.min(event.loaded, total), total);
      if (total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / total) * 100)));
      }
    };
    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        onTransferProgress?.(file.size, file.size);
        resolve();
      } else {
        reject(new Error(`上传失败（HTTP ${xhr.status}）`));
      }
    };
    xhr.onerror = () => {
      cleanup();
      reject(new Error("上传中断，请检查网络或 R2 CORS 配置"));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new Error("上传已取消"));
    };
    xhr.send(file);
  });
}

export async function uploadMediaFile(
  file: File,
  kind: MediaKind,
  acceptedTypes: string | undefined,
  onProgress: (percentage: number) => void,
  options?: UploadMediaOptions,
): Promise<string> {
  const validMime = kind === "image" ? IMAGE_MIME_TYPES.includes(file.type) : file.type.startsWith("video/");
  const allowedByCaller = !acceptedTypes || acceptedTypes.split(",").map((type) => type.trim()).includes(file.type);
  if (!validMime || !allowedByCaller) {
    throw new Error(kind === "image" ? "请选择 JPEG、PNG、WebP 或 GIF 图片" : "请选择视频文件");
  }

  let uploadFile: File;
  if (kind === "video") {
    const videoPreset = options?.videoPreset ?? "standard";
    if (videoPreset !== "original") {
      options?.onPhaseChange?.("compressing");
      onProgress(0);
    }
    const compression = await compressVideoFile(file, {
      preset: videoPreset,
      onProgress,
      signal: options?.signal,
    });
    uploadFile = compression.file;
    options?.onCompressionComplete?.(compression);
  } else {
    uploadFile = await prepareMediaUploadFile(file, kind);
  }

  if (options?.signal?.aborted) {
    throw new Error("上传已取消");
  }

  options?.onPhaseChange?.("uploading");
  options?.onTransferProgress?.(0, uploadFile.size);
  onProgress(0);

  const safeName = uploadFile.name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  const pathname = `uploads/work-${kind}-${Date.now()}-${safeName}`;
  const contentType = uploadFile.type || (kind === "image" ? "image/webp" : "video/mp4");

  const tokenRes = await fetch("/api/blob-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pathname, contentType, size: uploadFile.size }),
    signal: options?.signal,
  });
  if (!tokenRes.ok) {
    const payload = (await tokenRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || "无法获取上传地址");
  }
  const signed = (await tokenRes.json()) as {
    uploadUrl?: string;
    url?: string;
    headers?: Record<string, string>;
  };
  if (!signed.uploadUrl || !signed.url) throw new Error("上传签名返回不完整");

  await putFileWithProgress(
    signed.uploadUrl,
    uploadFile,
    signed.headers ?? { "Content-Type": contentType },
    onProgress,
    options?.onTransferProgress,
    options?.signal,
  );
  onProgress(100);
  return signed.url;
}

export type MediaUploadOptions = {
  kind: MediaKind;
  label: string;
  accept?: string;
  videoPreset?: VideoCompressionPreset;
  onUploaded: (url: string, meta?: { compressionSummary: string | null }) => void;
};

export function useMediaUpload({ kind, label, accept, videoPreset, onUploaded }: MediaUploadOptions) {
  const workbench = useOptionalAdminWorkbench();
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [phase, setPhase] = useState<UploadMediaPhase | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [transfer, setTransfer] = useState<{ loaded: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelUpload = useCallback(() => {
    abortRef.current?.abort();
  }, []);
  useEffect(() => cancelUpload, [cancelUpload]);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setPhase(kind === "video" && (videoPreset ?? "standard") !== "original" ? "compressing" : "uploading");
    setProgress(0);
    setTransfer(null);
    setStatusDetail(kind === "video" ? `原文件 ${formatFileSizeMB(file.size)}` : null);
    setError(null);
    let compressionSummary: string | null = null;
    try {
      const url = await uploadMediaFile(file, kind, accept, setProgress, {
        videoPreset,
        signal: controller.signal,
        onPhaseChange: setPhase,
        onCompressionComplete: (result) => {
          compressionSummary = buildCompressionSummary(result);
          setStatusDetail(describeCompressionStatus(result));
        },
        onTransferProgress: (loaded, total) => {
          setTransfer({ loaded, total });
        },
      });
      if (controller.signal.aborted) return;
      // The library owns its refresh and writes that single result to the shared cache.
      if (workbench && workbench.route.section !== "media") {
        void workbench.refreshMediaInventory({ silent: true });
      }
      onUploaded(url, { compressionSummary });
    } catch (uploadError) {
      if (controller.signal.aborted) {
        setError(null);
      } else {
        setError(uploadError instanceof Error ? uploadError.message : "上传失败，请重试");
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setUploading(false);
      setPhase(null);
      setTransfer(null);
      setStatusDetail(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const input: ReactNode = (
    <input
      ref={inputRef}
      type="file"
      accept={defaultAccept(kind, accept)}
      aria-label={label}
      onChange={(event) => void handleChange(event)}
      className="hidden"
      tabIndex={-1}
    />
  );

  const openFilePicker = useCallback(() => inputRef.current?.click(), []);

  return { input, openFilePicker, cancelUpload, uploading, phase, progress, statusDetail, transfer, error };
}

export function formatUploadProgressLabel(phase: UploadMediaPhase | null, progress: number): string {
  return phase === "compressing" ? `压缩中 ${progress}%` : `上传中 ${progress}%`;
}

export function MediaUploadButton({
  kind,
  label,
  accept,
  videoPreset,
  disabled = false,
  onUploaded,
  className,
}: MediaUploadOptions & { disabled?: boolean; className?: string }) {
  const { input, openFilePicker, uploading, phase, progress, error } = useMediaUpload({
    kind,
    label,
    accept,
    videoPreset,
    onUploaded,
  });

  return (
    <div className="space-y-1.5">
      {input}
      <Button type="button" size="sm" variant="outline" disabled={disabled || uploading} onClick={openFilePicker} className={className}>
        {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
        {uploading ? formatUploadProgressLabel(phase, progress) : label}
      </Button>
      {error ? <p role="alert" className="max-w-60 text-xs text-admin-danger">{error}</p> : null}
    </div>
  );
}

export type MediaPickerDialogProps = {
  kind: MediaKind;
  accept?: string;
  defaultVideoPreset?: VideoCompressionPreset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onSelect: (url: string) => void;
};

export function MediaPickerDialog({
  kind,
  accept,
  defaultVideoPreset = "standard",
  open,
  onOpenChange,
  value,
  onSelect,
}: MediaPickerDialogProps) {
  const { success: toastSuccess } = useToast();
  const workbench = useOptionalAdminWorkbench();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [localFiles, setLocalFiles] = useState<BlobFile[] | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localLoading, setLocalLoading] = useState(false);
  const localRequest = useRef<AbortController | null>(null);
  const refresh = workbench?.refreshMediaInventory;
  const inventory = workbench ? workbench.mediaInventory?.files : localFiles;
  const loadError = workbench ? workbench.mediaError : localError;
  const refreshing = workbench ? workbench.mediaRefreshing : localLoading;
  const loading = !inventory && !loadError;
  const files = useMemo(
    () => open && inventory ? filterMediaPickerFiles(inventory, kind, accept, query) : [],
    [accept, inventory, kind, open, query],
  );
  const [videoPreset, setVideoPreset] = useState<VideoCompressionPreset>(defaultVideoPreset);
  const kindLabel = kind === "image" ? "图片" : "视频";
  const upload = useMediaUpload({
    kind,
    accept,
    videoPreset: kind === "video" ? videoPreset : undefined,
    label: `上传${kindLabel}`,
    onUploaded: (url, meta) => {
      setQuery("");
      if (meta?.compressionSummary) {
        toastSuccess(`视频上传完成 · ${meta.compressionSummary}`);
      }
      onSelect(url);
    },
  });

  const loadFiles = useCallback(async () => {
    if (refresh) return refresh({ reusePending: true });
    localRequest.current?.abort();
    const controller = new AbortController();
    localRequest.current = controller;
    setLocalLoading(true);
    setLocalError(null);
    try {
      const response = await fetch("/api/blob-usage", { signal: controller.signal });
      if (!response.ok) throw new Error("无法加载媒体文件");
      const data = (await response.json()) as { files?: BlobFile[] };
      if (!Array.isArray(data.files)) throw new Error("媒体库返回了无效数据");
      if (!controller.signal.aborted) setLocalFiles(data.files);
    } catch (error) {
      if (!controller.signal.aborted) setLocalError(error instanceof Error ? error.message : "无法加载媒体文件");
    } finally {
      if (!controller.signal.aborted) setLocalLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    if (!open || inventory) return;
    const timer = window.setTimeout(() => void loadFiles(), 0);
    return () => {
      window.clearTimeout(timer);
      localRequest.current?.abort();
    };
  }, [inventory, loadFiles, open]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && upload.uploading) return;
    if (!nextOpen) setQuery("");
    onOpenChange(nextOpen);
  }

  const activePresetSpec = VIDEO_COMPRESSION_PRESETS[videoPreset];
  const transferText =
    upload.phase === "uploading" && upload.transfer && upload.transfer.total > 0
      ? `${formatFileSizeMB(upload.transfer.loaded)} / ${formatFileSizeMB(upload.transfer.total)}`
      : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={!upload.uploading} className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto bg-admin-panel ring-admin-line sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>选择{kindLabel}</DialogTitle>
          <DialogDescription>从媒体库选择，或上传新文件。</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            {upload.input}
            <Button type="button" size="sm" variant="outline" disabled={upload.uploading} onClick={upload.openFilePicker}>
              {upload.uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
              {upload.uploading ? formatUploadProgressLabel(upload.phase, upload.progress) : "上传新文件"}
            </Button>

            {kind === "video" && !upload.uploading ? (
              <div
                role="radiogroup"
                aria-label="视频上传压缩模式"
                className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-admin-line bg-admin-raised p-[3px]"
              >
                {VIDEO_PRESET_ORDER.map((preset) => {
                  const spec = VIDEO_COMPRESSION_PRESETS[preset];
                  const active = videoPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setVideoPreset(preset)}
                      className={cn(
                        "admin-compact h-9 rounded-md px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-admin-accent sm:h-7",
                        active
                          ? "bg-admin-selected font-medium text-admin-fg"
                          : "text-admin-fg-3 hover:text-admin-fg",
                      )}
                    >
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {upload.uploading ? (
              <>
                <div
                  className="h-1.5 min-w-[8rem] flex-1 overflow-hidden rounded-full bg-admin-raised"
                  role="progressbar"
                  aria-label={upload.phase === "compressing" ? "视频压缩进度" : "上传进度"}
                  aria-valuenow={upload.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full bg-admin-accent transition-[width]" style={{ width: `${upload.progress}%` }} />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={upload.cancelUpload}
                  className="px-2 text-admin-fg-2 hover:text-admin-fg"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  取消
                </Button>
              </>
            ) : null}
          </div>

          {upload.uploading && (upload.statusDetail || transferText) ? (
            <p className="font-admin-mono text-xs text-admin-fg-2">
              {[upload.statusDetail, transferText].filter(Boolean).join(" · ")}
            </p>
          ) : kind === "video" ? (
            <p className="flex items-center gap-1.5 text-xs text-admin-fg-3">
              <Sparkles aria-hidden="true" className="size-3 shrink-0 text-admin-accent" />
              <span>{activePresetSpec.description}（浏览器本地硬件加速，压缩后更大时自动保留原文件）</span>
            </p>
          ) : null}
        </div>
        {upload.error ? <p role="alert" className="text-xs text-admin-danger">{upload.error}</p> : null}

        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1">
            <AdminSearch id={searchId} label="搜索媒体文件" placeholder={`搜索${kindLabel}文件名`} value={query} onChange={setQuery} resultCount={files.length} />
          </div>
          <Button type="button" variant="outline" size="icon" className="size-[var(--ui-touch)] sm:size-9" aria-label="刷新媒体列表" title="刷新媒体列表" disabled={refreshing || upload.uploading} onClick={() => void loadFiles()}>
            <RefreshCw aria-hidden="true" className={refreshing ? "motion-safe:animate-spin" : ""} />
          </Button>
        </div>
        {loadError && inventory ? <p role="alert" className="text-xs text-admin-danger">刷新失败，已保留上次加载的文件。{loadError}</p> : null}
        <div className="max-h-[50dvh] min-h-32 overflow-y-auto overscroll-contain p-0.5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-admin-fg-2">
              <Loader2 className="animate-spin" aria-hidden="true" /> 正在加载媒体库…
            </div>
          ) : loadError && !inventory ? (
            <div className="space-y-3 py-8 text-center">
              <p role="alert" className="text-sm text-admin-danger">{loadError}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadFiles()}>重试</Button>
            </div>
          ) : files.length === 0 ? (
            <p className="py-12 text-center text-sm text-admin-fg-3">{query.trim() ? "没有匹配的文件，请尝试其他关键词。" : `没有可用的${kindLabel}。`}</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {files.map((file) => {
                const current = file.url === value;
                return (
                  <button
                    key={file.url}
                    type="button"
                    disabled={upload.uploading}
                    aria-label={`选择 ${file.pathname}`}
                    aria-current={current ? "true" : undefined}
                    onClick={() => { setQuery(""); onSelect(file.url); }}
                    className={cn(
                      "min-w-0 overflow-hidden rounded-lg bg-admin-raised text-left outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-admin-accent",
                      current ? "ring-2 ring-admin-accent" : "ring-1 ring-transparent hover:ring-admin-line-strong",
                    )}
                  >
                    <span className="relative block aspect-video bg-admin-canvas">
                      <MediaThumbnail file={file} image={kind === "image"} />
                      {current ? <span className="absolute top-1.5 left-1.5 rounded-[3px] bg-admin-accent px-1.5 text-xs font-medium text-admin-accent-fg">当前</span> : null}
                    </span>
                    <span className="block truncate px-2 pt-1.5 font-admin-mono text-xs text-admin-fg" title={file.pathname}>{mediaFileName(file.pathname)}</span>
                    <span className="block px-2 pb-1.5 font-admin-mono text-xs text-admin-fg-3">{file.sizeMB} MB</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
