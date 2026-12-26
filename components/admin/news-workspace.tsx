"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Newspaper,
  Plus,
  Save,
  SearchX,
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
import { useAdminWorkbench } from "@/components/admin/admin-workbench-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import { formatAdminDate } from "@/lib/admin-navigation";
import { filterAdminPosts, getPostKind, type NewsFilter } from "@/lib/admin-news";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "@/lib/admin-settings";
import type { SiteNoticeValue } from "@/lib/site-notice";
import { cn } from "@/lib/utils";
import type { PostItem } from "@/lib/types";

const fallbackError = "操作失败，请稍后重试。";

export function NewsWorkspace() {
  const {
    posts,
    upsertPost,
    removePost,
    notice,
    setNotice,
    navigate,
    setViewDirty,
  } = useAdminWorkbench();
  const { error: toastError, success: toastSuccess } = useToast();

  const [filter, setFilter] = useState<NewsFilter>("all");
  const [query, setQuery] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Pinned Site Notice state (lives right inside News!)
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeState, noticeDispatch] = useReducer(
    reduceSaveableSettingState<SiteNoticeValue>,
    notice,
    createSaveableSettingState,
  );
  const isNoticeDirty = isSaveableSettingDirty(noticeState);
  const noticeSaving = noticeState.status === "saving";

  const visiblePosts = useMemo(
    () => filterAdminPosts(posts, filter, query),
    [filter, posts, query],
  );
  const publishedCount = useMemo(() => posts.filter((p) => p.published).length, [posts]);
  const draftCount = posts.length - publishedCount;

  useEffect(() => {
    setViewDirty(isNoticeDirty);
    return () => setViewDirty(false);
  }, [isNoticeDirty, setViewDirty]);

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

  async function saveNotice(overrideDraft?: SiteNoticeValue) {
    const nextDraft = overrideDraft ?? noticeState.draft;
    noticeDispatch({ type: "save-start" });
    try {
      const response = await fetch("/api/notice", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextDraft),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "保存公告失败");
      noticeDispatch({ type: "save-success" });
      setNotice(nextDraft);
      toastSuccess(nextDraft.enabled ? "首页公告已保存并开启" : "首页公告已保存");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存公告失败";
      noticeDispatch({ type: "save-error", message });
      toastError(message);
    }
  }

  async function togglePublished(post: PostItem) {
    if (pendingId) return;
    const nextPublished = !post.published;
    setPendingId(post.id);
    // Optimistic update
    upsertPost({ ...post, published: nextPublished });
    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: post.title,
          body: post.body,
          tag: post.tag,
          published: nextPublished,
        }),
      });
      if (!response.ok) throw new Error(await getResponseError(response));
      toastSuccess(nextPublished ? "已发布" : "已转为草稿");
    } catch (error) {
      // Rollback
      upsertPost(post);
      toastError(error instanceof Error ? error.message : fallbackError);
    } finally {
      setPendingId(null);
    }
  }

  async function deletePost(post: PostItem) {
    if (pendingId) return;
    setConfirmDeleteId(null);
    setPendingId(post.id);
    removePost(post.id);
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await getResponseError(response));
      toastSuccess("内容已删除");
    } catch (error) {
      upsertPost(post);
      toastError(error instanceof Error ? error.message : fallbackError);
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="NEWS"
        subtitle="动态与公告"
        meta={`${posts.length} 条内容 · ${publishedCount} 已发布 · ${draftCount} 草稿`}
        actions={(
          <>
            <button
              type="button"
              onClick={() => navigate("/dashboard/news/new?type=short")}
              className={adminSecondaryActionClass}
            >
              <MessageCircle aria-hidden="true" />
              <span>发短动态</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/dashboard/news/new?type=article")}
              className={adminPrimaryActionClass}
            >
              <Plus aria-hidden="true" />
              <span>写文章</span>
            </button>
          </>
        )}
      />

      {/* Pinned Collapsible Homepage Site Notice Banner */}
      <section aria-label="首页公告横幅" className="admin-surface overflow-hidden rounded-xl">
        <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-admin-raised text-admin-accent">
              <Megaphone aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-medium text-admin-fg">首页顶部公告横幅</h2>
              <p className="mt-0.5 truncate text-xs text-admin-fg-3">
                {noticeState.draft.text.trim()
                  ? `${noticeState.draft.text.trim()}${noticeState.draft.href.trim() ? " ↗" : ""}`
                  : "未填写公告文案（仅首页开场后在顶部弹出 3 秒）"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <AdminStatus tone={noticeState.draft.enabled ? "published" : "draft"}>
              {noticeState.draft.enabled ? "已开启" : "已关闭"}
            </AdminStatus>
            <Switch
              className="data-[size=default]:h-6 data-[size=default]:w-10 px-1 after:inset-x-0 after:-inset-y-2.5"
              checked={noticeState.draft.enabled}
              disabled={noticeSaving}
              aria-label="启用首页公告"
              onCheckedChange={(enabled) => {
                const next = { ...noticeState.draft, enabled };
                noticeDispatch({ type: "change", value: next });
                if (!noticeOpen && !isNoticeDirty) {
                  void saveNotice(next);
                }
              }}
            />
            <button
              type="button"
              aria-expanded={noticeOpen}
              onClick={() => setNoticeOpen((v) => !v)}
              className={cn(adminSecondaryActionClass, "ml-auto max-sm:h-10")}
            >
              <span>{noticeOpen ? "收起" : "编辑公告"}</span>
              <ChevronDown
                aria-hidden="true"
                className={cn("size-3.5 transition-transform duration-200", noticeOpen && "rotate-180")}
              />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {noticeOpen ? (
            <motion.div
              key="notice-editor-body"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={ADMIN_SPRING}
              className="overflow-hidden border-t border-admin-line"
            >
              <div className="space-y-4 p-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="notice-text" className="text-xs text-admin-fg-2">
                      公告内容（最多 200 字）
                    </label>
                    <Input
                      id="notice-text"
                      value={noticeState.draft.text}
                      maxLength={200}
                      disabled={noticeSaving}
                      placeholder="例如：新作品《XXX》已上线，欢迎点击观看"
                      onChange={(event) =>
                        noticeDispatch({
                          type: "change",
                          value: { ...noticeState.draft, text: event.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="notice-href" className="text-xs text-admin-fg-2">
                      跳转链接（可选）
                    </label>
                    <Input
                      id="notice-href"
                      value={noticeState.draft.href}
                      maxLength={500}
                      disabled={noticeSaving}
                      placeholder="/works/...、/news/... 或 https://...；留空为纯文本"
                      onChange={(event) =>
                        noticeDispatch({
                          type: "change",
                          value: { ...noticeState.draft, href: event.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                {/* Live Homepage Banner Preview */}
                <div className="space-y-1.5">
                  <span className="text-xs text-admin-fg-3">前台贴顶横幅预览</span>
                  <div
                    aria-label="公告预览"
                    className="flex items-center justify-center gap-2.5 rounded-lg border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-center text-xs text-neutral-200"
                  >
                    <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0 text-white" />
                    <span className="truncate">
                      {noticeState.draft.text.trim() || "公告预览"}
                      {noticeState.draft.href.trim() ? " ↗" : ""}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div aria-live="polite">
                    {noticeSaving ? (
                      <AdminStatus tone="saving">保存中…</AdminStatus>
                    ) : noticeState.status === "error" ? (
                      <AdminStatus tone="error">{noticeState.error}</AdminStatus>
                    ) : isNoticeDirty ? (
                      <AdminStatus tone="dirty">公告有未保存更改</AdminStatus>
                    ) : noticeState.status === "saved" ? (
                      <AdminStatus tone="saved">公告已保存</AdminStatus>
                    ) : (
                      <AdminStatus tone="ordinary">已同步到首页</AdminStatus>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isNoticeDirty ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={noticeSaving}
                        onClick={() =>
                          noticeDispatch({ type: "change", value: { ...noticeState.saved } })
                        }
                      >
                        <Undo2 aria-hidden="true" />
                        撤销
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant={isNoticeDirty ? "default" : "outline"}
                      disabled={noticeSaving || !isNoticeDirty}
                      onClick={() => void saveNotice()}
                    >
                      {noticeSaving ? (
                        <Loader2 aria-hidden="true" className="animate-spin" />
                      ) : (
                        <Save aria-hidden="true" />
                      )}
                      {noticeSaving ? "保存中…" : "保存公告"}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </section>

      {/* Toolbar */}
      <AdminToolbar
        filters={(
          <AdminFilterGroup<NewsFilter>
            label="内容筛选"
            value={filter}
            options={[
              { value: "all", label: "全部", count: posts.length },
              { value: "published", label: "已发布", count: publishedCount },
              { value: "draft", label: "草稿", count: draftCount },
            ]}
            onChange={setFilter}
          />
        )}
        search={(
          <AdminSearch
            id="news-search"
            label="搜索内容"
            placeholder="搜索标题、正文或标签"
              resultCount={visiblePosts.length}
            value={query}
            onChange={setQuery}
          />
        )}
      />

      {/* News List */}
      {posts.length === 0 ? (
        <AdminEmptyState
          icon={Newspaper}
          title="还没有动态或文章"
          description="发布的短动态和 Markdown 文章会出现在首页 News 区域和 /news 归档页。"
          action={(
            <button
              type="button"
              onClick={() => navigate("/dashboard/news/new?type=short")}
              className={adminPrimaryActionClass}
            >
              <Plus aria-hidden="true" />新建短动态
            </button>
          )}
        />
      ) : visiblePosts.length === 0 ? (
        <AdminEmptyState
          icon={SearchX}
          title={query.trim() ? `没有匹配「${query.trim()}」的内容` : "当前筛选下没有内容"}
          action={(
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFilter("all");
                setQuery("");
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
              key={filter}
              aria-label="News 内容列表"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={ADMIN_MORPH_TRANSITION}
              className="relative divide-y divide-admin-line/60"
            >
              <AnimatePresence initial={false}>
                {visiblePosts.map((post) => {
                  const kind = getPostKind(post);
                  const isPending = pendingId === post.id;
                  const isConfirming = confirmDeleteId === post.id;
                  const TypeIcon = kind === "article" ? FileText : MessageCircle;
                  const content =
                    kind === "article"
                      ? post.title?.trim() || "未命名文章"
                      : post.body;

                  return (
                    <motion.li
                      key={post.id}
                      layout="position"
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                      transition={{ layout: ADMIN_SPRING_LAYOUT, ...ADMIN_MORPH_TRANSITION }}
                      className={cn(
                        "grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-admin-raised lg:grid-cols-[2.25rem_minmax(0,1fr)_7rem_5.5rem_6.5rem_auto]",
                        isConfirming && "bg-admin-danger/8 ring-1 ring-admin-danger/30",
                      )}
                    >
                      <span className="row-span-2 grid size-9 place-items-center rounded-lg bg-admin-raised text-admin-fg-3 lg:row-span-1">
                        <TypeIcon aria-hidden="true" className="size-4" />
                        <span className="sr-only">{kind === "article" ? "文章" : "短动态"}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/news/${post.id}/edit`)}
                        aria-label={`编辑 ${content}`}
                        title={content}
                        className="col-start-2 row-start-1 min-h-6 min-w-0 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent lg:col-auto lg:row-auto"
                      >
                        <span className="line-clamp-2 text-sm font-medium wrap-anywhere text-admin-fg sm:block sm:truncate">
                          {content}
                        </span>
                        {kind === "article" ? (
                          <span className="mt-0.5 block truncate text-xs text-admin-fg-3">
                            {post.body}
                          </span>
                        ) : null}
                      </button>

                      <span className="hidden min-w-0 truncate text-xs text-admin-fg-2 lg:block">
                        {post.tag ? (
                          <span className="inline-block rounded-md bg-admin-raised px-2 py-0.5 font-admin-mono text-[11px] text-admin-fg-2">
                            {post.tag}
                          </span>
                        ) : (
                          <span className="text-admin-fg-3">—</span>
                        )}
                      </span>

                      <div className="col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 lg:col-auto lg:row-auto">
                        <AdminStatus tone={post.published ? "published" : "draft"}>
                          {post.published ? "已发布" : "草稿"}
                        </AdminStatus>
                        <time
                          className="shrink-0 font-admin-mono text-xs text-admin-fg-3 tabular-nums lg:hidden"
                          dateTime={post.createdAt}
                        >
                          {formatAdminDate(post.createdAt)}
                        </time>
                        {post.tag ? (
                          <span className="max-w-full truncate rounded-md bg-admin-raised px-1.5 py-0.5 text-[11px] text-admin-fg-2 lg:hidden">
                            {post.tag}
                          </span>
                        ) : null}
                      </div>

                      <time
                        className="hidden font-admin-mono text-xs text-admin-fg-3 tabular-nums lg:block"
                        dateTime={post.createdAt}
                      >
                        {formatAdminDate(post.createdAt)}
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
                                disabled={isPending}
                                aria-label={`确认删除 ${content}`}
                                onClick={() => void deletePost(post)}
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
                              {post.published ? (
                                <a
                                  href={kind === "article" ? `/news/${post.id}` : "/news"}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`预览 ${content}`}
                                  title="在新窗口预览"
                                  className={adminIconActionClass}
                                >
                                  <ExternalLink aria-hidden="true" />
                                </a>
                              ) : null}
                              <Menu>
                                <MenuTrigger
                                  aria-label={`${content} 的更多操作`}
                                  disabled={isPending}
                                  className={adminIconActionClass}
                                >
                                  <MoreHorizontal aria-hidden="true" />
                                </MenuTrigger>
                                <MenuContent>
                                  <MenuItem
                                    onClick={() => navigate(`/dashboard/news/${post.id}/edit`)}
                                  >
                                    编辑内容
                                  </MenuItem>
                                  <MenuItem
                                    disabled={isPending}
                                    onClick={() => void togglePublished(post)}
                                  >
                                    {post.published ? (
                                      <EyeOff aria-hidden="true" className="size-3.5" />
                                    ) : (
                                      <Eye aria-hidden="true" className="size-3.5" />
                                    )}
                                    {post.published ? "转为草稿" : "立即发布"}
                                  </MenuItem>
                                  <MenuSeparator />
                                  <MenuItem
                                    disabled={isPending}
                                    onClick={() => setConfirmDeleteId(post.id)}
                                    className="text-admin-danger data-[highlighted]:bg-admin-danger/10 data-[highlighted]:text-admin-danger"
                                  >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    删除内容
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
    </div>
  );
}

async function getResponseError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: unknown };
    return typeof payload.error === "string" && payload.error ? payload.error : fallbackError;
  } catch {
    return fallbackError;
  }
}
