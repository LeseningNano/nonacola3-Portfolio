"use client";

/* eslint-disable @next/next/no-img-element -- Thumbnail URLs come from arbitrary-host video records. */

import { useEffect, useMemo, useReducer, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChevronDown,
  Clapperboard,
  ExternalLink,
  Film,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Save,
  SearchX,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  adminIconActionClass,
  adminPrimaryActionClass,
  adminSecondaryActionClass,
} from "@/components/admin/admin-action-styles";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminFilterGroup } from "@/components/admin/admin-filter-group";
import {
  ADMIN_MORPH_TRANSITION,
  ADMIN_SPRING,
  ADMIN_SPRING_LAYOUT,
} from "@/components/admin/admin-motion";
import { useSettingEditor } from "@/components/admin/setting-editor";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminRowActions, useDeleteConfirmation } from "@/components/admin/admin-row-actions";
import { AdminSearch } from "@/components/admin/admin-search";
import { AdminStatus } from "@/components/admin/admin-status";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import {
  useAdminWorkbench,
  useWorkspaceState,
  type ShowreelValue,
} from "@/components/admin/admin-workbench-context";
import { MediaField } from "@/components/admin/media-field";
import { focusEditorField, saveShortcut, useSaveShortcut } from "@/components/admin/editor-feedback";
import { settingsLimits } from "@/lib/editor-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuLinkItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import { formatAdminDate } from "@/lib/admin-navigation";
import {
  resolveShowreelSettings,
  validateShowreelDraft,
} from "@/lib/admin-settings";
import {
  filterAdminWorks,
  reduceOrderState,
  type ReorderItem,
  type WorkOrderState,
} from "@/lib/admin-works";
import { confirmAdminWrite, readSavedOrder, readWorkList } from "@/lib/admin-client";
import { cn, getEmbedUrl } from "@/lib/utils";
import type { Video } from "@/lib/types";

type WorksFilter = "all" | "featured";

function createOrderStateFromWorks(works: Video[]): WorkOrderState {
  const items: ReorderItem[] = works.map(({ id, featured }, order) => ({ id, featured, order }));
  return {
    initial: items.map((item) => ({ ...item })),
    items: items.map((item) => ({ ...item })),
    status: "clean",
    error: null,
  };
}

export function WorksWorkspace({ initialReorder = false }: { initialReorder?: boolean }) {
  const {
    works,
    setWorks,
    removeWork,
    showreel,
    setShowreel,
    route,
    navigate,
    setViewDirty,
    requestDiscard,
  } = useAdminWorkbench();
  const { error: toastError, success: toastSuccess, dismiss: dismissToast } = useToast();

  const [query, setQuery] = useWorkspaceState("works:query", "");
  const [featuredOnly, setFeaturedOnly] = useWorkspaceState("works:featuredOnly", false);
  const reorderMode =
    route.section === "works" && route.view === "list" ? route.reorder : initialReorder;
  const [showreelOpen, setShowreelOpen] = useWorkspaceState("works:showreelOpen", false);
  const [confirmDeleteId, setConfirmDeleteId] = useDeleteConfirmation();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline Reorder state
  const [orderState, orderDispatch] = useReducer(
    reduceOrderState,
    works,
    createOrderStateFromWorks,
  );
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [insertionIndex, setInsertionIndex] = useState<number | null>(null);
  const [orderAnnouncement, setOrderAnnouncement] = useState("");
  const [orderConflict, setOrderConflict] = useState(false);

  // Collapsible Showreel state
  const { state: showreelState, dispatch: showreelDispatch, dirty: isShowreelDirty, save, review } = useSettingEditor({
    initial: showreel, commit: setShowreel, endpoint: "/api/showreel", method: "POST", operation: "showreel",
  });
  const [previewingEmbed, setPreviewingEmbed] = useState(false);
  const [showreelSubmitted, setShowreelSubmitted] = useState(false);
  const showreelErrors = showreelSubmitted ? validateShowreelDraft(showreelState.draft) : {};

  const worksById = useMemo(() => new Map(works.map((w) => [w.id, w])), [works]);
  const visibleWorks = useMemo(
    () => filterAdminWorks(works, query, featuredOnly),
    [featuredOnly, query, works],
  );
  const featuredCount = useMemo(() => works.filter((w) => w.featured).length, [works]);

  const isOrderDirty = reorderMode && orderState.status !== "clean" && orderState.status !== "saved";

  useEffect(() => {
    setViewDirty(isOrderDirty || isShowreelDirty);
    return () => setViewDirty(false);
  }, [isOrderDirty, isShowreelDirty, setViewDirty]);

  function discardOrder(exit: boolean) {
    const proceed = () => {
      setOrderConflict(false);
      orderDispatch({ type: "cancel" });
      setOrderAnnouncement("已还原排序");
      if (exit) navigate("/dashboard/works", { replace: true, bypassGuard: true });
    };
    if (!isOrderDirty) return proceed();
    requestDiscard({
      title: "放弃本次排序？",
      description: "作品顺序和精选状态将恢复到上次保存的版本。",
      confirmLabel: "放弃排序",
      proceed,
    });
  }

  function toggleReorderMode() {
    if (reorderMode) {
      discardOrder(true);
    } else {
      setOrderConflict(false);
      // Sync order reducer with latest works before entering reorder mode
      orderDispatch({
        type: "save-success",
        items: createOrderStateFromWorks(works).items,
      });
      navigate("/dashboard/works?reorder=1", { replace: true, bypassGuard: true });
    }
  }

  async function reloadOrder() {
    dismissToast("works-order");
    orderDispatch({ type: "save-start" });
    try {
      const fresh = await readWorkList(await fetch("/api/videos", { cache: "no-store" }));
      setWorks(fresh);
      orderDispatch({ type: "save-success", items: createOrderStateFromWorks(fresh).items });
      setOrderConflict(false);
      if (!fresh.length) navigate("/dashboard/works", { replace: true, bypassGuard: true });
      toastSuccess("已载入最新作品列表", "works-order");
    } catch (error) {
      const message = error instanceof Error ? error.message : "载入失败，请重试";
      orderDispatch({ type: "save-error", message });
      toastError(message, "works-order");
    }
  }

  async function saveOrder() {
    if (!isOrderDirty || orderSaving) return;
    if (orderConflict) {
      requestDiscard({
        title: "载入最新作品列表？",
        description: "将放弃本页未保存的排序和精选更改。Showreel 的修改会保留。",
        confirmLabel: "载入最新列表",
        proceed: () => void reloadOrder(),
      });
      return;
    }
    dismissToast("works-order");
    orderDispatch({ type: "save-start" });
    try {
      const items = orderState.items.map((item, order) => ({ ...item, order }));
      const response = await fetch("/api/videos/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, previous: orderState.initial }),
      });
      if (response.status === 409) {
        setOrderConflict(true);
        orderDispatch({ type: "save-error", message: "作品列表已在其他页面更新，载入最新列表后才能重新排序" });
        return;
      }
      const committed = await readSavedOrder(response, items);

      orderDispatch({ type: "save-success", items: committed });
      setWorks((current) => {
        const byId = new Map(current.map((w) => [w.id, w]));
        const reordered = committed
          .map((item) => {
            const found = byId.get(item.id);
            return found ? { ...found, order: item.order, featured: item.featured } : null;
          })
          .filter((item): item is Video => item !== null);
        const savedIds = new Set(committed.map((item) => item.id));
        return [...reordered, ...current.filter((item) => !savedIds.has(item.id))];
      });
      toastSuccess("作品排序已保存", "works-order");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存排序失败";
      orderDispatch({ type: "save-error", message });
      toastError(message, "works-order");
    }
  }

  async function saveShowreel() {
    if (showreelSaving || !isShowreelDirty) return;
    const invalid = validateShowreelDraft(showreelState.draft);
    if (invalid.url || invalid.posterUrl) {
      setShowreelSubmitted(true);
      setShowreelOpen(true);
      const videoField = showreelState.draft.videoType === "upload" ? "showreel-video" : "showreel-url";
      focusEditorField(invalid.url ? videoField : "showreel-poster");
      return;
    }
    const value = showreelState.draft;
    const body = {
      showreelUrl: value.url.trim(), videoType: value.videoType,
      posterUrl: value.posterUrl.trim(), duration: value.duration.trim(),
    };
    if (await save(resolveShowreelSettings(body), body)) {
      setShowreelSubmitted(false);
      toastSuccess("Showreel 已保存", "showreel");
    } else {
      setShowreelOpen(true);
    }
  }

  async function deleteWork(id: string) {
    if (deletingId) return;
    setConfirmDeleteId(null);
    setDeletingId(id);
    try {
      const response = await fetch(`/api/videos/${id}`, { method: "DELETE" });
      await confirmAdminWrite(response, "删除失败");
      removeWork(id);
      toastSuccess("作品已删除", "work-delete:" + id);
    } catch (error) {
      toastError(error instanceof Error ? error.message : "删除失败", "work-delete:" + id);
    } finally {
      setDeletingId(null);
    }
  }

  function moveOrderItem(from: number, to: number) {
    if (orderSaving || to < 0 || to >= orderState.items.length || from === to) return;
    const title = worksById.get(orderState.items[from].id)?.title ?? "作品";
    orderDispatch({ type: "move", from, to });
    setOrderAnnouncement(`${title} 已移至第 ${to + 1} 位，共 ${orderState.items.length} 项`);
  }

  function finishDrag(to: number) {
    if (draggingIndex !== null && draggingIndex !== to) {
      moveOrderItem(draggingIndex, to);
    }
    setDraggingIndex(null);
    setInsertionIndex(null);
  }

  const orderSaving = orderState.status === "saving";
  const showreelSaving = showreelState.status === "saving";
  useSaveShortcut(() => {
    if (document.activeElement?.closest("[data-showreel-settings]")) {
      void saveShowreel();
    } else if (reorderMode) {
      if (isOrderDirty && !orderSaving && !orderConflict) void saveOrder();
    } else if (isShowreelDirty && !showreelSaving) void saveShowreel();
  });
  return (
    <>
      {review}
      <AdminPageHeader
        title="WORKS"
        subtitle="作品"
        meta={`${works.length} 个作品 · ${featuredCount} 个精选`}
        actions={(
          <>
            <button
              type="button"
              aria-expanded={showreelOpen}
              onClick={() => setShowreelOpen((open) => !open)}
              className={cn(
                adminSecondaryActionClass,
                showreelOpen && "border-admin-accent/40 bg-admin-selected text-admin-selected-fg",
              )}
            >
              <Clapperboard aria-hidden="true" className="max-[22rem]:hidden" />
              <span>Showreel</span>
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  isShowreelDirty ? "bg-admin-accent" : showreel.url.trim() ? "bg-admin-success" : "bg-admin-fg-3",
                )}
              />
              <ChevronDown
                aria-hidden="true"
                className={cn("size-3.5 transition-transform duration-200 motion-reduce:transition-none", showreelOpen && "rotate-180")}
              />
            </button>
            <button
              type="button"
              aria-pressed={reorderMode}
              disabled={orderSaving || Boolean(deletingId) || (!reorderMode && works.length === 0)}
              onClick={toggleReorderMode}
              className={cn(
                adminSecondaryActionClass,
                reorderMode && "border-admin-accent/50 bg-admin-accent/15 text-admin-accent-text",
              )}
            >
              <ArrowDownUp aria-hidden="true" className="max-[22rem]:hidden" />
              <span>{reorderMode ? "退出排序" : "排序模式"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/dashboard/works/new")}
              className={adminPrimaryActionClass}
            >
              <Plus aria-hidden="true" />
              <span>新建作品</span>
            </button>
          </>
        )}
      />

      {/* Collapsible Showreel Studio Drawer */}
      <AnimatePresence initial={false}>
        {showreelOpen ? (
          <motion.section
            key="showreel-panel"
            data-showreel-settings
            aria-label="Showreel 设置"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={ADMIN_SPRING}
            className="overflow-hidden"
          >
            {/* Keep the extra gap inside the animated height so it collapses with the panel. */}
            <div className="admin-surface admin-panel-body mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-line pb-4">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-medium text-admin-fg">Works Showreel</h2>
                  <p className="text-xs text-admin-fg-3">
                    首页 REEL 按钮与 Works 顶部播放的代表作影片，支持 B 站 / YouTube 嵌入或 R2 直链 MP4。
                  </p>
                </div>
                <AdminFilterGroup<ShowreelValue["videoType"]>
                  label="Showreel 来源类型"
                  value={showreelState.draft.videoType}
                  disabled={showreelSaving}
                  options={[
                    { value: "url", label: "嵌入链接" },
                    { value: "upload", label: "上传视频" },
                  ]}
                  onChange={(videoType) =>
                    showreelDispatch({
                      type: "change",
                      value: { ...showreelState.draft, videoType },
                    })
                  }
                />
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <AnimatePresence mode="wait" initial={false}>
                    {showreelState.draft.videoType === "url" ? (
                      <motion.div
                        key="sr-url"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={ADMIN_MORPH_TRANSITION}
                        className="space-y-3"
                      >
                        <MediaField
                          id="showreel-url"
                          label="Showreel 影片"
                          kind="video"
                          allowEmbed
                          size="large"
                          value={showreelState.draft.url}
                          error={showreelErrors.url}
                          disabled={showreelSaving}
                          onChange={(url, source) => {
                            setPreviewingEmbed(false);
                            showreelDispatch({
                              type: "change",
                              value: { ...showreelState.draft, url, videoType: source === "library" ? "upload" : "url" },
                            });
                          }}
                          actions={
                            showreelState.draft.url ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setPreviewingEmbed((v) => !v)}
                              >
                                {previewingEmbed ? "收起预览" : "预览播放"}
                              </Button>
                            ) : null
                          }
                        />
                        {previewingEmbed && showreelState.draft.url ? (
                          <div className="overflow-hidden rounded-lg bg-black">
                            <iframe
                              src={getEmbedUrl(showreelState.draft.url)}
                              title="Showreel 预览"
                              className="aspect-video w-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : null}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="sr-upload"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={ADMIN_MORPH_TRANSITION}
                      >
                        <MediaField
                          id="showreel-video"
                          label="Showreel 视频文件"
                          error={showreelErrors.url}
                          kind="video"
                          size="large"
                          value={showreelState.draft.url}
                          disabled={showreelSaving}
                          onChange={(url) =>
                            showreelDispatch({ type: "change", value: { ...showreelState.draft, url } })
                          }
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-4 lg:col-span-5">
                  <MediaField
                    id="showreel-poster"
                    label="Showreel 封面"
                    error={showreelErrors.posterUrl}
                    kind="image"
                    value={showreelState.draft.posterUrl}
                    disabled={showreelSaving}
                    onChange={(posterUrl) =>
                      showreelDispatch({ type: "change", value: { ...showreelState.draft, posterUrl } })
                    }
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="showreel-duration" className="text-xs text-admin-fg-2">
                      时长标注（可选）
                    </label>
                    <Input
                      id="showreel-duration"
                      value={showreelState.draft.duration}
                      maxLength={settingsLimits.duration}
                      placeholder="01:03"
                      disabled={showreelSaving}
                      onChange={(event) =>
                        showreelDispatch({
                          type: "change",
                          value: { ...showreelState.draft, duration: event.target.value },
                        })
                      }
                      className="font-admin-mono sm:text-xs md:text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-line pt-4">
                <div aria-live="polite">
                  {showreelSaving ? (
                    <AdminStatus tone="saving">保存中…</AdminStatus>
                  ) : showreelState.status === "error" ? (
                    <AdminStatus tone="error">{showreelState.error}</AdminStatus>
                  ) : isShowreelDirty ? (
                    <AdminStatus tone="dirty">Showreel 有未保存更改</AdminStatus>
                  ) : showreelState.status === "saved" ? (
                    <AdminStatus tone="saved">Showreel 已保存</AdminStatus>
                  ) : (
                    <AdminStatus tone="ordinary">已同步到公开页面</AdminStatus>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isShowreelDirty ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={showreelSaving}
                      onClick={() =>
                        showreelDispatch({ type: "change", value: { ...showreelState.saved } })
                      }
                    >
                      <Undo2 aria-hidden="true" />
                      撤销
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant={isShowreelDirty ? "default" : "outline"}
                    disabled={showreelSaving || !isShowreelDirty}
                    {...saveShortcut}
                    onClick={() => void saveShowreel()}
                  >
                    {showreelSaving ? (
                      <Loader2 aria-hidden="true" className="animate-spin" />
                    ) : (
                      <Save aria-hidden="true" />
                    )}
                    {showreelSaving ? "保存中…" : "保存 Showreel"}
                  </Button>
                </div>
              </div>
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Main Content: Normal List vs Inline Reorder Mode */}
      <AnimatePresence mode="wait" initial={false}>
        {reorderMode ? (
          <motion.div
            key="works-reorder-mode"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="mt-4 space-y-4"
          >
            <div className="admin-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-admin-fg-2">
              <div className="flex items-center gap-2">
                <Sparkles aria-hidden="true" className="size-3.5 text-admin-accent" />
                <span className="hidden sm:inline">拖动左侧把手，或聚焦把手后按 ↑ ↓ 调整顺序。按 Home / End 移至首尾。</span>
                <span className="sm:hidden">点击上下箭头调整顺序，或切换精选状态。</span>
              </div>
              <span className="font-admin-mono text-admin-fg-3">共 {orderState.items.length} 项</span>
            </div>

            {orderState.error ? (
              <p
                role="alert"
                className="rounded-lg border border-admin-danger/30 bg-admin-danger/10 px-4 py-3 text-sm text-admin-danger"
              >
                {orderState.error}。{orderConflict ? "当前修改仍保留。" : "你的排序修改仍保留，可以重试保存。"}
              </p>
            ) : null}

            <p role="status" className="sr-only">{orderAnnouncement}</p>
            <div className={cn("admin-surface p-2", isOrderDirty && "mb-24")}>
              <ol className="relative space-y-1">
                {orderState.items.map((item, index) => {
                  const work = worksById.get(item.id);
                  const title = work?.title ?? item.id;
                  const insertionVisible = insertionIndex === index && draggingIndex !== index;

                  return (
                    <motion.li
                      key={item.id}
                      layout="position"
                      transition={ADMIN_SPRING_LAYOUT}
                      onDragEnter={() => { if (draggingIndex !== null) setInsertionIndex(index); }}
                      onDragOver={(event) => {
                        if (draggingIndex === null) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        setInsertionIndex(index);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        finishDrag(index);
                      }}
                      className="relative"
                    >
                      {insertionVisible ? (
                        <motion.div
                          layoutId="work-order-insertion-line"
                          transition={ADMIN_SPRING}
                          data-insertion-target="true"
                          className={cn(
                            "absolute right-2 left-2 h-0.5 rounded-full bg-admin-accent",
                            draggingIndex !== null && draggingIndex < index ? "-bottom-[3px]" : "-top-[3px]",
                          )}
                          aria-hidden="true"
                        />
                      ) : null}
                      <div
                        className={cn(
                          "grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg p-2 transition-[background-color,opacity,transform] duration-150 hover:bg-admin-raised sm:grid-cols-[auto_auto_6rem_minmax(0,1fr)_auto_auto]",
                          draggingIndex === index && "scale-[0.99] opacity-50",
                        )}
                      >
                        <button
                          type="button"
                          draggable={!orderSaving}
                          disabled={orderSaving}
                          aria-keyshortcuts="ArrowUp ArrowDown Home End"
                          onKeyDown={(event) => {
                            const dest = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: orderState.items.length - 1 };
                            if (!(event.key in dest)) return;
                            event.preventDefault();
                            moveOrderItem(index, dest[event.key as keyof typeof dest]);
                            const handle = event.currentTarget;
                            requestAnimationFrame(() => {
                              handle.focus({ preventScroll: true });
                              handle.scrollIntoView({ block: "nearest" });
                            });
                          }}
                          onDragStart={(event) => {
                            setDraggingIndex(index);
                            setInsertionIndex(index);
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", item.id);
                          }}
                          onDragEnd={() => {
                            setDraggingIndex(null);
                            setInsertionIndex(null);
                          }}
                          aria-label={`拖动 ${title} 调整排序`}
                          className="hidden size-9 cursor-grab scroll-my-24 items-center justify-center rounded-md text-admin-fg-3 hover:bg-admin-selected hover:text-admin-fg focus-visible:outline-2 focus-visible:outline-admin-accent active:cursor-grabbing disabled:opacity-50 sm:inline-flex"
                        >
                          <GripVertical className="size-4" />
                        </button>

                        <span className="w-7 text-center font-admin-mono text-xs text-admin-fg-3 tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>

                        <div className="hidden aspect-video w-24 overflow-hidden rounded-md bg-admin-raised sm:block">
                          {work?.thumbnail ? (
                            <img src={work.thumbnail} alt="" className="size-full object-cover" />
                          ) : (
                            <span className="grid size-full place-items-center">
                              <Film aria-hidden="true" className="size-4 text-admin-fg-3" />
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-admin-fg">{title}</p>
                          <p className="truncate font-admin-mono text-xs text-admin-fg-3">
                            {work?.category ?? "未分类"}
                          </p>
                        </div>

                        <label className="col-start-2 row-start-2 flex cursor-pointer items-center gap-2 sm:col-auto sm:row-auto">
                          <Switch
                            checked={item.featured}
                            disabled={orderSaving}
                            aria-label={`${title} 设为精选`}
                            onCheckedChange={(checked) =>
                              orderDispatch({ type: "featured", index, featured: checked })
                            }
                          />
                          <AdminStatus tone={item.featured ? "featured" : "ordinary"}>
                            {item.featured ? "精选" : "普通"}
                          </AdminStatus>
                        </label>

                        <div className="col-start-3 row-span-2 row-start-1 flex justify-end gap-0.5 sm:col-auto sm:row-span-1 sm:row-auto">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={orderSaving || index === 0}
                            className="size-[var(--ui-touch)] sm:size-9"
                            onClick={() => moveOrderItem(index, index - 1)}
                            aria-label={`上移 ${title}`}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={orderSaving || index === orderState.items.length - 1}
                            className="size-[var(--ui-touch)] sm:size-9"
                            onClick={() => moveOrderItem(index, index + 1)}
                            aria-label={`下移 ${title}`}
                          >
                            <ArrowDown />
                          </Button>
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            </div>

            <AnimatePresence>
              {isOrderDirty ? (
                <motion.div
                  key="order-dirty-bar"
                  data-order-actions
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 20, opacity: 0 }}
                  transition={ADMIN_SPRING}
                  className="fixed right-4 bottom-5 left-4 z-40 mx-auto max-w-xl md:left-[calc(var(--admin-sidebar-width)+1.5rem)]"
                >
                  <div className="admin-surface flex items-center justify-between gap-2 p-3 shadow-2xl backdrop-blur-md sm:px-4">
                    <AdminStatus tone={orderSaving ? "saving" : orderState.status === "error" ? "error" : "dirty"}>
                      {orderConflict ? (orderSaving ? "载入中" : "列表有更新") : orderSaving ? "保存中" : orderState.status === "error" ? "保存失败" : "排序未保存"}
                    </AdminStatus>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={orderSaving}
                        className="h-[var(--ui-touch)] sm:h-[var(--ui-field)]"
                        onClick={() => discardOrder(false)}
                      >
                        取消
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={orderSaving}
                        className="h-[var(--ui-touch)] sm:h-[var(--ui-field)]"
                        {...(orderConflict ? {} : saveShortcut)}
                        onClick={() => void saveOrder()}
                      >
                        {orderConflict ? <RefreshCw aria-hidden="true" /> : <Save aria-hidden="true" />}
                        {orderConflict ? (orderSaving ? "载入中…" : "载入最新列表") : orderSaving ? "保存中…" : "保存排序"}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            key="works-list-mode"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="mt-4 space-y-4"
          >
            <AdminToolbar
              filters={(
                <AdminFilterGroup<WorksFilter>
                  label="作品筛选"
                  value={featuredOnly ? "featured" : "all"}
                  options={[
                    { value: "all", label: "全部", count: works.length },
                    { value: "featured", label: "精选", count: featuredCount },
                  ]}
                  onChange={(value) => setFeaturedOnly(value === "featured")}
                />
              )}
              search={(
                <AdminSearch
                  id="works-search"
                  label="搜索作品"
                  placeholder="搜索标题、分类、职责或工具"
                  resultCount={visibleWorks.length}
                  value={query}
                  onChange={setQuery}
                />
              )}
            />

            {works.length === 0 ? (
              <AdminEmptyState
                icon={Film}
                title="还没有作品"
                description="新建第一个作品后，它会出现在这里。"
                action={(
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard/works/new")}
                    className={adminPrimaryActionClass}
                  >
                    <Plus aria-hidden="true" />新建作品
                  </button>
                )}
              />
            ) : visibleWorks.length === 0 ? (
              <AdminEmptyState
                icon={SearchX}
                title={query.trim() ? `没有匹配「${query.trim()}」的作品` : "还没有精选作品"}
                action={(
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setFeaturedOnly(false);
                    }}
                  >
                    清除筛选
                  </Button>
                )}
              />
            ) : (
              <div className="admin-surface p-2">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.ul
                    key={featuredOnly ? "featured" : "all"}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={ADMIN_MORPH_TRANSITION}
                    className="admin-list-rows relative"
                  >
                    <AnimatePresence initial={false}>
                      {visibleWorks.map((work) => {
                        const meta = [work.category, work.role, work.tools].filter(Boolean).join(" · ");
                        const isDeleting = deletingId === work.id;
                        const isConfirming = confirmDeleteId === work.id;

                        return (
                          <motion.li
                            key={work.id}
                            layout="position"
                            initial={false}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                            transition={{ layout: ADMIN_SPRING_LAYOUT, ...ADMIN_MORPH_TRANSITION }}
                            data-admin-work-row
                            aria-busy={isDeleting}
                            className={cn(
                              "group grid min-w-0 grid-cols-[clamp(4.5rem,26vw,6.5rem)_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4 gap-y-1 rounded-lg transition-colors hover:bg-admin-raised sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] lg:grid-cols-[8rem_minmax(0,1fr)_5.5rem_6.5rem_auto]",
                              isConfirming && "bg-admin-danger/8 ring-1 ring-admin-danger/30",
                            )}
                          >
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => navigate(`/dashboard/works/${work.id}/edit`)}
                              aria-label={`编辑 ${work.title}`}
                              className="row-span-2 block aspect-video w-full overflow-hidden rounded-lg bg-admin-raised text-left lg:row-span-1"
                            >
                              {work.thumbnail ? (
                                <img
                                  loading="lazy"
                                  decoding="async"
                                  src={work.thumbnail}
                                  alt=""
                                  className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                />
                              ) : (
                                <span className="grid size-full place-items-center">
                                  <Film aria-hidden="true" className="size-5 text-admin-fg-3" />
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => navigate(`/dashboard/works/${work.id}/edit`)}
                              title={meta ? `${work.title} · ${meta}` : work.title}
                              className="col-start-2 row-start-1 min-w-0 self-end rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent lg:col-auto lg:row-auto lg:self-center"
                            >
                              <span className="line-clamp-2 text-sm font-medium wrap-anywhere text-admin-fg sm:block sm:truncate">
                                {work.title}
                              </span>
                              {meta ? (
                                <span className={cn(
                                  "mt-1 font-admin-mono text-xs wrap-anywhere text-admin-fg-3",
                                  query.trim() ? "block" : "line-clamp-2 sm:block sm:truncate",
                                )}>
                                  {meta}
                                </span>
                              ) : null}
                            </button>

                            <div className="col-start-2 row-start-2 self-start lg:col-auto lg:row-auto lg:self-center">
                              <AdminStatus tone={isDeleting ? "saving" : work.featured ? "featured" : "ordinary"}>
                                {isDeleting ? "删除中…" : work.featured ? "精选" : "普通"}
                              </AdminStatus>
                            </div>

                            <time
                              className="hidden font-admin-mono text-xs text-admin-fg-3 tabular-nums lg:block"
                              dateTime={work.updatedAt}
                              title="最后更新"
                            >
                              {formatAdminDate(work.updatedAt)}
                            </time>

                            <AdminRowActions
                              confirming={isConfirming}
                              disabled={Boolean(deletingId)}
                              label={work.title}
                              onDelete={() => void deleteWork(work.id)}
                              onCancel={() => setConfirmDeleteId(null)}
                            >
                              <a
                                href={`/works/${work.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`预览 ${work.title}`}
                                title="在新窗口预览"
                                className={cn(adminIconActionClass, "hidden sm:inline-flex")}
                              >
                                <ExternalLink aria-hidden="true" />
                              </a>
                              <Menu>
                                <MenuTrigger
                                  aria-label={`${work.title} 的更多操作`}
                                  disabled={isDeleting}
                                  className={adminIconActionClass}
                                >
                                  <MoreHorizontal aria-hidden="true" />
                                </MenuTrigger>
                                <MenuContent>
                                  <MenuItem
                                    onClick={() => navigate(`/dashboard/works/${work.id}/edit`)}
                                  >
                                    编辑作品
                                  </MenuItem>
                                  <MenuLinkItem
                                    href={`/works/${work.id}`}
                                    target="_blank"
                                    className="sm:hidden"
                                  >
                                    <ExternalLink aria-hidden="true" className="size-3.5" />
                                    在新窗口预览
                                  </MenuLinkItem>
                                  <MenuSeparator />
                                  <MenuItem
                                    disabled={Boolean(deletingId)}
                                    onClick={() => setConfirmDeleteId(work.id)}
                                    className="text-admin-danger data-[highlighted]:bg-admin-danger/10 data-[highlighted]:text-admin-danger"
                                  >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    {isDeleting ? "删除中…" : "删除作品"}
                                  </MenuItem>
                                </MenuContent>
                              </Menu>
                            </AdminRowActions>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </motion.ul>
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
