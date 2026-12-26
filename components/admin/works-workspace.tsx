"use client";

/* eslint-disable @next/next/no-img-element -- Thumbnail URLs come from arbitrary-host video records. */

import { useEffect, useMemo, useReducer, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Check,
  ChevronDown,
  Clapperboard,
  ExternalLink,
  Film,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Plus,
  Save,
  SearchX,
  Sparkles,
  Trash2,
  Undo2,
  X,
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
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSearch } from "@/components/admin/admin-search";
import { AdminStatus } from "@/components/admin/admin-status";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import {
  useAdminWorkbench,
  type ShowreelValue,
} from "@/components/admin/admin-workbench-context";
import { MediaField } from "@/components/admin/media-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuLinkItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import { formatAdminDate } from "@/lib/admin-navigation";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "@/lib/admin-settings";
import {
  filterAdminWorks,
  reduceOrderState,
  type ReorderItem,
  type WorkOrderState,
} from "@/lib/admin-works";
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
  } = useAdminWorkbench();
  const { error: toastError, success: toastSuccess } = useToast();

  const [query, setQuery] = useState("");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const reorderMode =
    route.section === "works" && route.view === "list" ? route.reorder : initialReorder;
  const [showreelOpen, setShowreelOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Inline Reorder state
  const [orderState, orderDispatch] = useReducer(
    reduceOrderState,
    works,
    createOrderStateFromWorks,
  );
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [insertionIndex, setInsertionIndex] = useState<number | null>(null);

  // Collapsible Showreel state
  const [showreelState, showreelDispatch] = useReducer(
    reduceSaveableSettingState<ShowreelValue>,
    showreel,
    createSaveableSettingState,
  );
  const [previewingEmbed, setPreviewingEmbed] = useState(false);

  const worksById = useMemo(() => new Map(works.map((w) => [w.id, w])), [works]);
  const visibleWorks = useMemo(
    () => filterAdminWorks(works, query, featuredOnly),
    [featuredOnly, query, works],
  );
  const featuredCount = useMemo(() => works.filter((w) => w.featured).length, [works]);

  const isOrderDirty =
    reorderMode && JSON.stringify(orderState.items) !== JSON.stringify(orderState.initial);
  const isShowreelDirty = isSaveableSettingDirty(showreelState);

  useEffect(() => {
    setViewDirty(isOrderDirty || isShowreelDirty);
    return () => setViewDirty(false);
  }, [isOrderDirty, isShowreelDirty, setViewDirty]);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = window.setTimeout(() => setConfirmDeleteId(null), 5000);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmDeleteId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirmDeleteId]);

  function toggleReorderMode() {
    if (reorderMode) {
      if (isOrderDirty) {
        orderDispatch({ type: "cancel" });
      }
      navigate("/dashboard/works", { replace: true, bypassGuard: true });
    } else {
      // Sync order reducer with latest works before entering reorder mode
      orderDispatch({
        type: "save-success",
        items: works.map(({ id, featured }, order) => ({ id, featured, order })),
      });
      navigate("/dashboard/works?reorder=1", { replace: true, bypassGuard: true });
    }
  }

  async function saveOrder() {
    orderDispatch({ type: "save-start" });
    try {
      const committed = orderState.items.map((item, order) => ({ ...item, order }));
      const response = await fetch("/api/videos/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: committed }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "保存排序失败");

      orderDispatch({ type: "save-success", items: committed });
      setWorks((current) => {
        const byId = new Map(current.map((w) => [w.id, w]));
        return committed
          .map((item) => {
            const found = byId.get(item.id);
            return found ? { ...found, order: item.order, featured: item.featured } : null;
          })
          .filter((item): item is Video => item !== null);
      });
      toastSuccess("作品排序已保存");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存排序失败";
      orderDispatch({ type: "save-error", message });
      toastError(message);
    }
  }

  async function saveShowreel() {
    showreelDispatch({ type: "save-start" });
    try {
      const draft = showreelState.draft;
      const response = await fetch("/api/showreel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showreelUrl: draft.url,
          videoType: draft.videoType,
          posterUrl: draft.posterUrl,
          duration: draft.duration,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "保存 Showreel 失败");
      showreelDispatch({ type: "save-success" });
      setShowreel(draft);
      toastSuccess("Showreel 已保存");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败，请重试";
      showreelDispatch({ type: "save-error", message });
      toastError(message);
    }
  }

  async function deleteWork(id: string) {
    setConfirmDeleteId(null);
    setDeletingId(id);
    try {
      const response = await fetch(`/api/videos/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败");
      removeWork(id);
      toastSuccess("作品已删除");
    } catch (error) {
      toastError(error instanceof Error ? error.message : "删除失败");
    } finally {
      setDeletingId(null);
    }
  }

  function finishDrag(to: number) {
    if (draggingIndex !== null && draggingIndex !== to) {
      orderDispatch({ type: "move", from: draggingIndex, to });
    }
    setDraggingIndex(null);
    setInsertionIndex(null);
  }

  const orderSaving = orderState.status === "saving";
  const showreelSaving = showreelState.status === "saving";

  return (
    <div className="space-y-5">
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
              <Clapperboard aria-hidden="true" />
              <span>Showreel</span>
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  showreel.url.trim() ? "bg-admin-success" : "bg-admin-fg-3",
                )}
              />
              <ChevronDown
                aria-hidden="true"
                className={cn("size-3.5 transition-transform duration-200", showreelOpen && "rotate-180")}
              />
            </button>
            <button
              type="button"
              aria-pressed={reorderMode}
              disabled={works.length < 2}
              onClick={toggleReorderMode}
              className={cn(
                adminSecondaryActionClass,
                reorderMode && "border-admin-accent/50 bg-admin-accent/15 text-admin-accent-text",
              )}
            >
              <ArrowDownUp aria-hidden="true" />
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
            aria-label="Showreel 设置"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={ADMIN_SPRING}
            className="overflow-hidden"
          >
            <div className="admin-surface rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-line pb-3.5">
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
                          disabled={showreelSaving}
                          onChange={(url) =>
                            showreelDispatch({ type: "change", value: { ...showreelState.draft, url } })
                          }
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
                      maxLength={20}
                      placeholder="01:03"
                      disabled={showreelSaving}
                      onChange={(event) =>
                        showreelDispatch({
                          type: "change",
                          value: { ...showreelState.draft, duration: event.target.value },
                        })
                      }
                      className="h-9 font-admin-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-line pt-3.5">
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
            className="space-y-4"
          >
            <div className="admin-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs text-admin-fg-2">
              <div className="flex items-center gap-2">
                <Sparkles aria-hidden="true" className="size-3.5 text-admin-accent" />
                <span>拖动左侧把手或使用上下箭头调整展示顺序，也可直接切换「精选」开关。</span>
              </div>
              <span className="font-admin-mono text-admin-fg-3">共 {orderState.items.length} 项</span>
            </div>

            {orderState.error ? (
              <p
                role="alert"
                className="rounded-lg border border-admin-danger/30 bg-admin-danger/10 px-4 py-3 text-sm text-admin-danger"
              >
                {orderState.error}。你的排序修改仍保留，可以重试保存。
              </p>
            ) : null}

            <div className={cn("admin-surface rounded-xl p-2", isOrderDirty && "mb-20")}>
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
                      onDragEnter={() => setInsertionIndex(index)}
                      onDragOver={(event) => {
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
                          className="hidden size-8 cursor-grab items-center justify-center rounded-md text-admin-fg-3 hover:bg-admin-selected hover:text-admin-fg active:cursor-grabbing disabled:opacity-50 sm:inline-flex"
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
                            onClick={() => orderDispatch({ type: "move", from: index, to: index - 1 })}
                            aria-label={`上移 ${title}`}
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={orderSaving || index === orderState.items.length - 1}
                            onClick={() => orderDispatch({ type: "move", from: index, to: index + 1 })}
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
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 20, opacity: 0 }}
                  transition={ADMIN_SPRING}
                  className="fixed right-4 bottom-5 left-4 z-40 mx-auto max-w-xl md:left-[calc(var(--admin-sidebar-width)+1.5rem)]"
                >
                  <div className="admin-surface flex items-center justify-between gap-4 rounded-xl px-4 py-3 shadow-2xl backdrop-blur-md">
                    <AdminStatus tone={orderState.status === "error" ? "error" : "dirty"}>
                      排序有未保存的更改
                    </AdminStatus>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={orderSaving}
                        onClick={() => orderDispatch({ type: "cancel" })}
                      >
                        取消
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={orderSaving}
                        onClick={() => void saveOrder()}
                      >
                        <Save aria-hidden="true" />
                        {orderSaving ? "保存中…" : "保存排序"}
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
            className="space-y-4"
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
              <div className="admin-surface rounded-xl p-2">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.ul
                    key={featuredOnly ? "featured" : "all"}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={ADMIN_MORPH_TRANSITION}
                    className="relative divide-y divide-admin-line/60"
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
                            className={cn(
                              "group grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-admin-raised sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] lg:grid-cols-[8rem_minmax(0,1fr)_5.5rem_6.5rem_auto]",
                              isConfirming && "bg-admin-danger/8 ring-1 ring-admin-danger/30",
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => navigate(`/dashboard/works/${work.id}/edit`)}
                              aria-label={`编辑 ${work.title}`}
                              className="row-span-2 block aspect-video w-[6.5rem] overflow-hidden rounded-md bg-admin-raised text-left sm:w-[7.5rem] lg:row-span-1 lg:w-32"
                            >
                              {work.thumbnail ? (
                                <img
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
                              <AdminStatus tone={work.featured ? "featured" : "ordinary"}>
                                {work.featured ? "精选" : "普通"}
                              </AdminStatus>
                            </div>

                            <time
                              className="hidden font-admin-mono text-xs text-admin-fg-3 tabular-nums lg:block"
                              dateTime={work.updatedAt}
                              title="最后更新"
                            >
                              {formatAdminDate(work.updatedAt)}
                            </time>

                            <div className="col-start-3 row-span-2 row-start-1 flex items-center justify-end gap-1 lg:col-auto lg:row-span-1 lg:row-auto">
                              <AnimatePresence mode="wait" initial={false}>
                                {isConfirming ? (
                                  <motion.div
                                    key="confirm"
                                    initial={{ opacity: 0, scale: 0.94 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.94 }}
                                    transition={ADMIN_MORPH_TRANSITION}
                                    className="inline-flex items-center gap-1"
                                  >
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      aria-label={`确认删除 ${work.title}`}
                                      onClick={() => void deleteWork(work.id)}
                                      className="inline-flex h-7 items-center gap-1 rounded-md bg-admin-danger px-2.5 text-xs font-medium text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.97] disabled:opacity-50"
                                    >
                                      <Check aria-hidden="true" className="size-3" />
                                      确认删除
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="取消删除"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className={adminIconActionClass}
                                    >
                                      <X aria-hidden="true" />
                                    </button>
                                  </motion.div>
                                ) : (
                                  <motion.div
                                    key="actions"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={ADMIN_MORPH_TRANSITION}
                                    className="flex items-center gap-0.5"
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
                                          disabled={isDeleting}
                                          onClick={() => setConfirmDeleteId(work.id)}
                                          className="text-admin-danger data-[highlighted]:bg-admin-danger/10 data-[highlighted]:text-admin-danger"
                                        >
                                          <Trash2 aria-hidden="true" className="size-3.5" />
                                          {isDeleting ? "删除中…" : "删除作品"}
                                        </MenuItem>
                                      </MenuContent>
                                    </Menu>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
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
    </div>
  );
}
