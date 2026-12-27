"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpDown,
  ArrowUpRight,
  Check,
  ChevronDown,
  ImageIcon,
  Images,
  Loader2,
  RefreshCw,
  SearchX,
  Sparkles,
  Upload,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import {
  adminIconActionClass,
  adminPrimaryActionClass,
  adminSecondaryActionClass,
} from "@/components/admin/admin-action-styles";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminFilterGroup } from "@/components/admin/admin-filter-group";
import { AdminMediaSkeleton } from "@/components/admin/admin-media-skeleton";
import { MediaThumbnail } from "@/components/admin/media-thumbnail";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { mediaFileName, mediaReferenceHref } from "@/lib/admin-media-source";
import { confirmAdminWrite } from "@/lib/admin-client";
import { formatAdminDate } from "@/lib/admin-navigation";
import {
  AdminConfirmDeleteButton,
  AdminCopyButton,
  ADMIN_MORPH_TRANSITION,
  ADMIN_SPRING,
  ADMIN_SPRING_LAYOUT,
} from "@/components/admin/admin-motion";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSearch } from "@/components/admin/admin-search";
import { AdminStatus } from "@/components/admin/admin-status";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import { useOptionalAdminWorkbench, useWorkspaceState } from "@/components/admin/admin-workbench-context";
import {
  formatUploadProgressLabel,
  uploadMediaFile,
  useMediaUpload,
  type UploadMediaPhase,
} from "@/components/admin/media-picker";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { useToast } from "@/components/toast";
import {
  filterMediaFiles,
  reduceMediaLibraryState,
  sortMediaFiles,
  type MediaFile,
  type MediaLibraryFilter,
  type MediaLibrarySort,
} from "@/lib/admin-media";
import { buildCompressionSummary, describeCompressionStatus, formatFileSizeMB } from "@/lib/compress-video";
import { cn } from "@/lib/utils";
import { createMediaInventoryRequestController, type InventoryRequest } from "./media-library-inventory";

type Inventory = {
  count: number;
  totalSize: number;
  totalSizeMB: string;
  files: MediaFile[];
};

const fallbackError = "操作失败，请稍后重试。";

const mediaSortOptions: Array<{ value: MediaLibrarySort; label: string }> = [
  { value: "newest", label: "最新上传" },
  { value: "oldest", label: "最早上传" },
  { value: "size-desc", label: "体积从大到小" },
  { value: "size-asc", label: "体积从小到大" },
  { value: "name-asc", label: "名称 A–Z" },
  { value: "used-first", label: "使用中优先" },
];

export function MediaLibrary() {
  const workbench = useOptionalAdminWorkbench();
  const setMediaInventory = workbench?.setMediaInventory;
  const { error: toastError, success: toastSuccess } = useToast();

  const initialFiles = workbench?.mediaInventory?.files ?? [];
  const [state, dispatch] = useReducer(reduceMediaLibraryState, {
    files: initialFiles,
    snapshot: null,
    deletingUrl: null,
    error: null,
  });
  const [inventory, setInventory] = useState<Pick<Inventory, "count" | "totalSize" | "totalSizeMB"> | null>(() =>
    workbench?.mediaInventory
      ? {
          count: workbench.mediaInventory.count,
          totalSize: workbench.mediaInventory.totalSize,
          totalSizeMB: workbench.mediaInventory.totalSizeMB,
        }
      : null,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loading = !inventory && !loadError;
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [filter, setFilter] = useWorkspaceState<MediaLibraryFilter>("media:filter", "all");
  const [sort, setSort] = useWorkspaceState<MediaLibrarySort>("media:sort", "newest");
  const [query, setQuery] = useWorkspaceState("media:query", "");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoads, setPreviewLoads] = useState<Record<string, number>>({});
  const preview = previewUrl ? state.files.find((file) => file.url === previewUrl) : undefined;
  const [dragActive, setDragActive] = useState(false);
  const [dropUpload, setDropUpload] = useState<{
    name: string;
    phase: UploadMediaPhase;
    progress: number;
    detail: string | null;
    transfer: { loaded: number; total: number } | null;
  } | null>(null);
  const dropAbortRef = useRef<AbortController | null>(null);
  useEffect(() => () => dropAbortRef.current?.abort(), []);
  const [inventoryRequest] = useState(() => createMediaInventoryRequestController(setRefreshing));

  const invalidateInventoryRequests = useCallback(() => {
    inventoryRequest.invalidate();
  }, [inventoryRequest]);

  // 仅在挂载时读取工作台快照。刷新依赖稳定的 setter，写回缓存不会再次发起请求。
  const loadInventory = useCallback(async () => {
    const request: InventoryRequest = inventoryRequest.start();
    setLoadError(null);
    try {
      const response = await fetch("/api/blob-usage", { signal: request.controller.signal });
      if (!response.ok) throw new Error(await responseError(response));
      const data = (await response.json()) as Partial<Inventory>;
      if (!Array.isArray(data.files) || typeof data.count !== "number" || typeof data.totalSizeMB !== "string") {
        throw new Error("媒体库返回了无效数据");
      }
      if (!inventoryRequest.isCurrent(request)) return;
      const nextInventory: Inventory = {
        count: data.count,
        totalSize: data.totalSize ?? 0,
        totalSizeMB: data.totalSizeMB,
        files: data.files,
      };
      setMediaInventory?.(nextInventory);
      dispatch({ type: "replace-files", files: nextInventory.files });
      setInventory({ count: nextInventory.count, totalSize: nextInventory.totalSize, totalSizeMB: nextInventory.totalSizeMB });
    } catch (error) {
      if (!inventoryRequest.isCurrent(request) || request.controller.signal.aborted) return;
      setLoadError(error instanceof Error ? error.message : fallbackError);
    } finally {
      inventoryRequest.finish(request);
    }
  }, [inventoryRequest, setMediaInventory]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInventory();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      invalidateInventoryRequests();
    };
  }, [invalidateInventoryRequests, loadInventory]);

  const visibleFiles = useMemo(
    () => sortMediaFiles(filterMediaFiles(state.files, filter, query), sort),
    [filter, query, sort, state.files],
  );

  async function deleteFile(file: MediaFile) {
    if (file.references.length > 0 || state.deletingUrl) return;

    invalidateInventoryRequests();
    dispatch({ type: "delete-start", url: file.url });
    try {
      const response = await fetch("/api/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: file.url }),
      });
      if (response.status === 409) {
        const payload = (await response.json().catch(() => ({}))) as { error?: unknown; references?: unknown };
        if (isMediaReferences(payload.references)) {
          const message = "文件现已被引用，不能删除。";
          dispatch({ type: "delete-conflict", message, references: payload.references });
          const references = payload.references;
          setMediaInventory?.((prev) => prev ? {
            ...prev, files: prev.files.map((item) => item.url === file.url ? { ...item, references } : item),
          } : prev);
          setFilter("all");
          toastError(message, "media-delete:" + file.url);
          return;
        }
        throw new Error(errorMessage(payload));
      }
      await confirmAdminWrite(response, "删除失败，请稍后重试。");
      dispatch({ type: "delete-success" });
      if (inventory) {
        const nextTotalSize = Math.max(0, inventory.totalSize - file.size);
        const next = {
          count: Math.max(0, inventory.count - 1),
          totalSize: nextTotalSize,
          totalSizeMB: (nextTotalSize / (1024 * 1024)).toFixed(2),
        };
        setInventory(next);
        setMediaInventory?.((prev) =>
          prev
            ? { ...next, files: prev.files.filter((item) => item.url !== file.url) }
            : prev,
        );
      }
      toastSuccess("媒体已删除", "media-delete:" + file.url);
      setSuccessMessage(`媒体已删除：${file.pathname}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : fallbackError;
      dispatch({ type: "delete-error", message });
      toastError(message, "media-delete:" + file.url);
    }
  }

  function onMediaSelected(_url?: string, meta?: { compressionSummary: string | null }) {
    toastSuccess(meta?.compressionSummary ? `上传完成 · ${meta.compressionSummary}` : "上传完成");
    void loadInventory();
  }

  async function handleDropFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file || dropAbortRef.current || activeUpload) return;
    if (event.dataTransfer.files.length > 1) {
      toastError("请一次拖入一个文件。");
      return;
    }

    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!kind) {
      toastError("仅支持拖拽上传图片或视频文件");
      return;
    }

    const initialPhase: UploadMediaPhase = kind === "video" ? "compressing" : "uploading";
    const controller = new AbortController();
    dropAbortRef.current = controller;
    setDropUpload({
      name: file.name,
      phase: initialPhase,
      progress: 0,
      detail: kind === "video" ? `原文件 ${formatFileSizeMB(file.size)}` : null,
      transfer: null,
    });
    let compressionSummary: string | null = null;
    try {
      await uploadMediaFile(
        file,
        kind,
        undefined,
        (progress) => setDropUpload((prev) => (prev ? { ...prev, progress } : null)),
        {
          videoPreset: kind === "video" ? "standard" : undefined,
          signal: controller.signal,
          onPhaseChange: (phase) => setDropUpload((prev) => (prev ? { ...prev, phase } : null)),
          onCompressionComplete: (result) => {
            compressionSummary = buildCompressionSummary(result);
            setDropUpload((prev) =>
              prev ? { ...prev, detail: describeCompressionStatus(result) } : null,
            );
          },
          onTransferProgress: (loaded, total) => {
            setDropUpload((prev) => (prev ? { ...prev, transfer: { loaded, total } } : null));
          },
        },
      );
      if (controller.signal.aborted) return;
      toastSuccess(
        compressionSummary
          ? `已上传 ${file.name} · ${compressionSummary}`
          : `已上传 ${file.name}`,
      );
      void loadInventory();
    } catch (error) {
      if (!controller.signal.aborted) {
        toastError(error instanceof Error ? error.message : "上传失败，请重试");
      }
    } finally {
      if (dropAbortRef.current === controller) {
        dropAbortRef.current = null;
      }
      setDropUpload(null);
    }
  }

  const imageUpload = useMediaUpload({ kind: "image", label: "上传图片", onUploaded: onMediaSelected });
  const videoStandardUpload = useMediaUpload({
    kind: "video",
    label: "上传视频（Web 压缩）",
    videoPreset: "standard",
    onUploaded: onMediaSelected,
  });
  const videoHeroUpload = useMediaUpload({
    kind: "video",
    label: "上传首页背景视频（静音压缩）",
    videoPreset: "hero",
    onUploaded: onMediaSelected,
  });
  const videoOriginalUpload = useMediaUpload({
    kind: "video",
    label: "上传原画视频（不压缩）",
    videoPreset: "original",
    onUploaded: onMediaSelected,
  });
  const activeUpload = imageUpload.uploading
    ? imageUpload
    : videoStandardUpload.uploading
      ? videoStandardUpload
      : videoHeroUpload.uploading
        ? videoHeroUpload
        : videoOriginalUpload.uploading
          ? videoOriginalUpload
          : null;
  const uploadError =
    imageUpload.error ??
    videoStandardUpload.error ??
    videoHeroUpload.error ??
    videoOriginalUpload.error;
  const counts = useMemo(() => ({
    all: state.files.length,
    image: filterMediaFiles(state.files, "image", "").length,
    video: filterMediaFiles(state.files, "video", "").length,
    unused: filterMediaFiles(state.files, "unused", "").length,
  }), [state.files]);

  return (
    <div
      className="relative space-y-5"
      onDragOver={(event) => {
        event.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragActive(false);
        }
      }}
      onDrop={(event) => void handleDropFiles(event)}
    >
      {imageUpload.input}
      {videoStandardUpload.input}
      {videoHeroUpload.input}
      {videoOriginalUpload.input}

      {/* Drag & Drop Upload Overlay */}
      <AnimatePresence>
        {dragActive ? (
          <motion.div
            key="media-drop-overlay"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="pointer-events-none fixed inset-4 z-40 grid place-items-center rounded-2xl border-2 border-dashed border-admin-accent bg-admin-canvas/85 backdrop-blur-sm md:left-[calc(var(--admin-sidebar-width)+1rem)]"
          >
            <div className="flex flex-col items-center gap-2 text-center">
              <UploadCloud aria-hidden="true" className="size-10 text-admin-accent" />
              <p className="text-base font-medium text-admin-fg">松开以上传到 Cloudflare R2 媒体库</p>
              <p className="text-xs text-admin-fg-3">支持 JPG / PNG / WebP / GIF 与 MP4 / WebM 视频</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AdminPageHeader
        title="LIBRARY"
        subtitle="媒体库"
        meta={inventory ? `${inventory.count} 个文件 · ${inventory.totalSizeMB} MB · 支持直接拖拽文件到页面上传` : "正在读取存储信息…"}
        actions={(
          <Menu>
            <MenuTrigger className={adminPrimaryActionClass} disabled={Boolean(state.deletingUrl) || Boolean(activeUpload) || Boolean(dropUpload)}>
              {activeUpload || dropUpload ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Upload aria-hidden="true" />}
              {activeUpload
                ? formatUploadProgressLabel(activeUpload.phase, activeUpload.progress)
                : dropUpload
                  ? formatUploadProgressLabel(dropUpload.phase, dropUpload.progress)
                  : "上传"}
              {activeUpload || dropUpload ? null : <ChevronDown aria-hidden="true" />}
            </MenuTrigger>
            <MenuContent>
              <MenuItem onClick={imageUpload.openFilePicker}><ImageIcon aria-hidden="true" className="size-3.5 text-admin-fg-3" />上传图片</MenuItem>
              <MenuItem onClick={videoStandardUpload.openFilePicker}><Sparkles aria-hidden="true" className="size-3.5 text-admin-accent" />上传视频（Web 压缩）</MenuItem>
              <MenuItem onClick={videoHeroUpload.openFilePicker}><Sparkles aria-hidden="true" className="size-3.5 text-admin-accent" />上传首页背景（静音压缩）</MenuItem>
              <MenuItem onClick={videoOriginalUpload.openFilePicker}><Video aria-hidden="true" className="size-3.5 text-admin-fg-3" />上传原画视频（不压缩）</MenuItem>
            </MenuContent>
          </Menu>
        )}
      />

      {uploadError ? <p role="alert" className="text-xs text-admin-danger">{uploadError}</p> : null}

      {/* Floating Upload / Compression Progress Pill */}
      <AnimatePresence>
        {dropUpload || activeUpload ? (
          <motion.div
            key="upload-progress"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={ADMIN_SPRING}
            className="admin-surface space-y-1.5 rounded-xl px-4 py-2.5 text-xs"
          >
            <div className="flex items-center gap-3">
              <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-admin-accent" />
              <span className="min-w-0 truncate text-admin-fg">
                {(dropUpload?.phase ?? activeUpload?.phase) === "compressing" ? "正在浏览器压缩" : "正在上传"}
                {dropUpload?.name ? `：${dropUpload.name}` : ""}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-admin-raised">
                <div
                  className="h-full bg-admin-accent transition-[width] duration-150"
                  style={{ width: `${dropUpload?.progress ?? activeUpload?.progress ?? 0}%` }}
                />
              </div>
              <span className="shrink-0 font-admin-mono text-admin-fg-2 tabular-nums">
                {formatUploadProgressLabel(
                  dropUpload?.phase ?? activeUpload?.phase ?? null,
                  dropUpload?.progress ?? activeUpload?.progress ?? 0,
                )}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (dropUpload) dropAbortRef.current?.abort();
                  else activeUpload?.cancelUpload();
                }}
                className="h-6 px-1.5 text-xs text-admin-fg-2 hover:text-admin-fg"
              >
                <X aria-hidden="true" className="size-3.5" />
                取消
              </Button>
            </div>
            {(() => {
              const detail = dropUpload ? dropUpload.detail : activeUpload?.statusDetail;
              const transfer = dropUpload ? dropUpload.transfer : activeUpload?.transfer;
              const phase = dropUpload ? dropUpload.phase : activeUpload?.phase;
              const transferText =
                phase === "uploading" && transfer && transfer.total > 0
                  ? `${formatFileSizeMB(transfer.loaded)} / ${formatFileSizeMB(transfer.total)}`
                  : null;
              const line = [detail, transferText].filter(Boolean).join(" · ");
              return line ? <p className="pl-6 font-admin-mono text-[11px] text-admin-fg-3">{line}</p> : null;
            })()}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AdminToolbar
        filters={(
          <AdminFilterGroup<MediaLibraryFilter>
            label="媒体筛选"
            value={filter}
            options={[
              { value: "all", label: "全部", count: counts.all },
              { value: "image", label: "图片", count: counts.image },
              { value: "video", label: "视频", count: counts.video },
              { value: "unused", label: "未使用", count: counts.unused },
            ]}
            onChange={setFilter}
          />
        )}
        search={<AdminSearch id="media-search" label="搜索文件名或引用标题" placeholder="文件名、引用标题" value={query} onChange={setQuery} resultCount={loading || !inventory ? undefined : visibleFiles.length} />}
        actions={(
          <>
            <Menu>
              <MenuTrigger
                aria-label="排序方式"
                title="排序方式"
                disabled={Boolean(state.deletingUrl) || loading}
                className={adminSecondaryActionClass}
              >
                <ArrowUpDown aria-hidden="true" />
                <span>{mediaSortOptions.find((option) => option.value === sort)?.label ?? "最新上传"}</span>
              </MenuTrigger>
              <MenuContent>
                {mediaSortOptions.map((option) => (
                  <MenuItem key={option.value} onClick={() => setSort(option.value)}>
                    <Check
                      aria-hidden="true"
                      className={cn("size-3.5 text-admin-accent", sort === option.value ? "opacity-100" : "opacity-0")}
                    />
                    {option.label}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
            <button
              type="button"
              aria-label="刷新列表"
              title="刷新列表"
              onClick={() => void loadInventory()}
              disabled={Boolean(state.deletingUrl) || refreshing}
              className={adminIconActionClass}
            >
              <RefreshCw aria-hidden="true" className={refreshing ? "animate-spin motion-reduce:animate-none" : undefined} />
            </button>
          </>
        )}
      />

      {state.deletingUrl ? <p role="status" aria-live="polite" className="admin-surface rounded-lg px-3.5 py-2.5 text-sm text-admin-fg-2">正在删除媒体，完成前不能刷新媒体库。</p> : null}
      {successMessage ? <p role="status" aria-live="polite" className="sr-only">{successMessage}</p> : null}
      {state.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-admin-danger/30 bg-admin-danger/10 px-3.5 py-2.5 text-sm text-admin-danger">
          <p role="alert">删除未完成，文件已恢复：{state.error}</p>
          {state.retryFile ? <Button type="button" size="sm" variant="outline" className="max-w-full" title={state.retryFile.pathname} onClick={() => void deleteFile(state.retryFile!)}>重新尝试删除 <span className="truncate">{mediaFileName(state.retryFile.pathname)}</span></Button> : null}
        </div>
      ) : null}
      {loading ? <AdminMediaSkeleton /> : null}
      {!loading && loadError ? (
        <div className="admin-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
          <p role="alert" className="text-sm text-admin-danger">{inventory ? "刷新失败，已保留上次加载的文件。" : ""}{loadError}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadInventory()}>重试</Button>
        </div>
      ) : null}
      {!loading && !loadError && state.files.length === 0 ? (
        <AdminEmptyState icon={Images} title="媒体库还没有文件" description="点击右上角上传，或直接把图片/视频拖到这里。" />
      ) : null}
      {!loading && state.files.length > 0 && visibleFiles.length === 0 ? (
        <AdminEmptyState
          icon={SearchX}
          title={query.trim() ? `没有匹配「${query.trim()}」的媒体` : "当前筛选下没有媒体"}
          action={<Button type="button" variant="outline" size="sm" onClick={() => { setFilter("all"); setQuery(""); }}>清除筛选</Button>}
        />
      ) : null}
      {!loading && visibleFiles.length > 0 ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={filter}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="relative grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3.5"
          >
            <AnimatePresence initial={false}>
              {visibleFiles.map((file) => (
                <MediaCard
                  key={file.url} file={file} previewLoads={previewLoads[file.url]}
                  deleting={state.deletingUrl === file.url} deleteLocked={Boolean(state.deletingUrl)}
                  onDelete={deleteFile} onPreview={setPreviewUrl}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      ) : null}
      <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreviewUrl(null); }}>
        {preview ? (
          <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-auto rounded-xl bg-admin-panel text-admin-fg sm:max-w-3xl">
            <DialogHeader className="min-w-0 pr-8">
              <DialogTitle className="wrap-anywhere">{mediaFileName(preview.pathname)}</DialogTitle>
              <DialogDescription className="font-admin-mono text-xs text-admin-fg-2">
                {preview.sizeMB} MB{preview.uploadedAt ? ` · 上传于 ${formatAdminDate(preview.uploadedAt)}` : ""}
              </DialogDescription>
            </DialogHeader>
            <LibraryPreview
              key={preview.url}
              file={preview}
              onReady={() => setPreviewLoads(prev => ({
                ...prev, [preview.url]: (prev[preview.url] ?? 0) + 1,
              }))}
            />
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 font-admin-mono text-xs wrap-anywhere text-admin-fg-2">{preview.pathname}</p>
              <AdminCopyButton value={preview.url} ariaLabel="复制文件链接" />
              <a href={preview.url} target="_blank" rel="noopener noreferrer" className={adminIconActionClass} aria-label="打开原文件" title="打开原文件">
                <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
            <div className="space-y-2 border-t border-admin-line pt-3">
              <h3 className="text-sm font-medium">{preview.references.length ? `使用位置 · ${preview.references.length}` : "暂无内容引用此文件"}</h3>
              {preview.references.map((reference) => (
                <a
                  key={reference.kind + ":" + reference.id + ":" + reference.field}
                  href={mediaReferenceHref(reference)}
                  onClick={(event) => {
                    if (!workbench || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    if (reference.kind === "showreel" || reference.kind === "showreel-poster") {
                      workbench.memory.write("works:showreelOpen", true);
                    }
                    setPreviewUrl(null);
                    workbench.navigate(mediaReferenceHref(reference));
                  }}
                  title={reference.label}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md bg-admin-raised px-3 py-2.5 text-sm hover:text-admin-accent-text focus-visible:outline-2 focus-visible:outline-admin-accent sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <span className="line-clamp-2 min-w-0 wrap-anywhere">{reference.label}</span>
                  <span className="text-xs text-admin-fg-2 max-sm:col-start-1">{referenceFieldLabel(reference.kind)}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1" />
                </a>
              ))}
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}

function isImageFile(file: MediaFile) {
  return /\.(jpe?g|png|webp|gif|avif|svg)(?:[?#]|$)/i.test(file.pathname);
}

function LibraryPreview({ file, onReady }: { file: MediaFile; onReady: () => void }) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  function ready() {
    setStatus("ready");
    if (status !== "ready") onReady();
  }
  function failed() {
    setStatus("failed");
  }

  if (status === "failed") {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg bg-admin-raised p-4">
        <p role="alert" className="text-sm text-admin-fg-2">预览加载失败</p>
        <Button type="button" size="sm" variant="outline" onClick={() => setStatus("loading")}>
          <RefreshCw aria-hidden="true" />重试预览
        </Button>
      </div>
    );
  }

  return (
    <div className="relative grid min-h-32 place-items-center overflow-hidden rounded-lg bg-black">
      {status !== "ready" ? (
        <span role="status" className="pointer-events-none absolute flex items-center gap-2 text-xs text-white">
          <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />正在加载预览
        </span>
      ) : null}
      {isImageFile(file) ? (
        // eslint-disable-next-line @next/next/no-img-element -- User-managed remote asset.
        <img src={file.url} alt={mediaFileName(file.pathname)} onLoad={ready} onError={failed}
          className="max-h-[52dvh] w-full object-contain" />
      ) : (
        <video src={file.url} controls playsInline preload="metadata" onLoadedMetadata={ready} onError={failed}
          className="max-h-[52dvh] w-full" />
      )}
    </div>
  );
}

function MediaCard({ file, previewLoads, deleting, deleteLocked, onDelete, onPreview }: {
  file: MediaFile;
  previewLoads?: number;
  deleting: boolean;
  deleteLocked: boolean;
  onDelete: (file: MediaFile) => void;
  onPreview: (url: string) => void;
}) {
  const isImage = isImageFile(file);
  const referenced = file.references.length > 0;
  const referenceLabels = file.references.map((reference) => (
    reference.kind === "hero" || reference.kind === "hero-poster" || reference.kind === "showreel"
      ? reference.label
      : `${reference.label} · ${referenceFieldLabel(reference.kind)}`
  ));

  return (
    <motion.article
      layout="position"
      initial={false}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ layout: ADMIN_SPRING_LAYOUT, ...ADMIN_MORPH_TRANSITION }}
      className="admin-surface group min-w-0 overflow-hidden rounded-xl transition-[border-color,box-shadow] duration-200 hover:border-admin-line-strong"
    >
      <button
        type="button"
        aria-label={`预览 ${file.pathname}`}
        aria-haspopup="dialog"
        onClick={() => onPreview(file.url)}
        className="relative block aspect-video w-full cursor-zoom-in overflow-hidden bg-admin-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-admin-accent"
      >
        <MediaThumbnail file={file} image={isImage} previewLoads={previewLoads} />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] text-white backdrop-blur-xs">
          {isImage ? <ImageIcon aria-hidden="true" className="size-3" /> : <Video aria-hidden="true" className="size-3" />}
          {isImage ? "图片" : "视频"}
        </span>
      </button>
      <div className="min-w-0 space-y-2 p-3">
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <p className="min-w-0 truncate font-admin-mono text-xs text-admin-fg" title={file.pathname}>{mediaFileName(file.pathname)}</p>
          <p className="shrink-0 font-admin-mono text-[11px] text-admin-fg-3 tabular-nums">{file.sizeMB} MB</p>
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          {referenced ? (
            <p className="min-w-0 flex-1 truncate text-xs text-admin-fg-2" title={referenceLabels.join("\n")}>
              使用中 · {referenceLabels.join("、")}
            </p>
          ) : (
            <AdminStatus tone="draft">未使用</AdminStatus>
          )}
          <div className="flex shrink-0 items-center gap-0.5">
            <AdminCopyButton value={file.url} ariaLabel={`复制 ${file.pathname} 链接`} />
            {!referenced ? (
              <AdminConfirmDeleteButton
                pending={deleting}
                disabled={deleteLocked}
                ariaLabel={`删除 ${file.pathname}`}
                title="永久删除此文件（仅检查数据库内精确托管 URL）"
                onConfirm={() => void onDelete(file)}
              />
            ) : null}
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function referenceFieldLabel(kind: MediaFile["references"][number]["kind"]): string {
  const labels: Record<MediaFile["references"][number]["kind"], string> = {
    hero: "Hero 背景视频",
    "hero-poster": "Hero 视频封面",
    showreel: "Works Showreel",
    "showreel-poster": "Works Showreel 封面",
    "work-embed": "作品视频",
    "work-thumbnail": "作品缩略图",
    "work-body": "作品详情内容",
    "post-body": "News 内容",
  };
  return labels[kind];
}

async function responseError(response: Response): Promise<string> {
  try {
    return errorMessage((await response.json()) as { error?: unknown });
  } catch {
    return fallbackError;
  }
}

function errorMessage(payload: { error?: unknown }): string {
  return typeof payload.error === "string" && payload.error ? payload.error : fallbackError;
}

function isMediaReferences(value: unknown): value is MediaFile["references"] {
  return Array.isArray(value) && value.every((reference) => (
    typeof reference === "object"
    && reference !== null
    && typeof reference.kind === "string"
    && typeof reference.id === "string"
    && typeof reference.label === "string"
    && typeof reference.field === "string"
  ));
}
