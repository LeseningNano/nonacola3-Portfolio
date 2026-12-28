"use client";

import { confirmAdminWrite, updatePostVisibility } from "@/lib/admin-client";
import { settingsLimits } from "@/lib/editor-validation";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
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
import { useAdminWorkbench, useWorkspaceState } from "@/components/admin/admin-workbench-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuLinkItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import { formatAdminDate } from "@/lib/admin-navigation";
import { filterAdminPosts, getAdminPostPreview, getPostKind, type NewsFilter } from "@/lib/admin-news";
import {
  validateNoticeDraft,
} from "@/lib/admin-settings";
import { resolveSiteNotice, type SiteNoticeValue } from "@/lib/site-notice";
import { FieldError, fieldFeedback, focusEditorField, saveShortcut, useSaveShortcut } from "@/components/admin/editor-feedback";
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

  const [filter, setFilter] = useWorkspaceState<NewsFilter>("news:filter", "all");
  const [query, setQuery] = useWorkspaceState("news:query", "");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useDeleteConfirmation();

  // Pinned Site Notice state (lives right inside News!)
  const [noticeOpen, setNoticeOpen] = useWorkspaceState("news:noticeOpen", false);
  const { state: noticeState, dispatch: noticeDispatch, dirty: isNoticeDirty, save, review } = useSettingEditor({
    initial: notice, commit: setNotice, endpoint: "/api/notice", method: "PUT", operation: "notice",
  });
  const noticeSaving = noticeState.status === "saving";
  const [noticeSubmitted, setNoticeSubmitted] = useState(false);
  const noticeErrors = noticeSubmitted ? validateNoticeDraft(noticeState.draft) : {};
  useSaveShortcut(() => {
    if (isNoticeDirty && !noticeSaving) void saveNotice();
  });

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

  async function saveNotice(overrideDraft?: SiteNoticeValue) {
    if (noticeSaving) return;
    const draft = overrideDraft ?? noticeState.draft;
    const invalid = validateNoticeDraft(draft);
    if (invalid.text || invalid.href) {
      setNoticeSubmitted(true);
      setNoticeOpen(true);
      focusEditorField(invalid.text ? "notice-text" : "notice-href");
      return;
    }
    const nextDraft = resolveSiteNotice(draft);
    if (await save(nextDraft)) {
      setNoticeSubmitted(false);
      toastSuccess(nextDraft.enabled ? "首页公告已保存并开启" : "首页公告已保存", "notice");
    } else {
      setNoticeOpen(true);
    }
  }

  async function togglePublished(post: PostItem) {
    if (pendingId) return;
    const nextPublished = !post.published;
    setPendingId(post.id);
    try {
      const saved = await updatePostVisibility(post.id, nextPublished);
      upsertPost(saved);
      toastSuccess(nextPublished ? "已发布" : "已转为草稿", "post-visibility:" + post.id);
    } catch (error) {
      toastError(error instanceof Error ? error.message : fallbackError, "post-visibility:" + post.id);
    } finally {
      setPendingId(null);
    }
  }

  async function deletePost(post: PostItem) {
    if (pendingId) return;
    setConfirmDeleteId(null);
    setPendingId(post.id);
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      await confirmAdminWrite(response, "删除失败，请稍后重试。");
      removePost(post.id);
      toastSuccess("内容已删除", "post-delete:" + post.id);
    } catch (error) {
      toastError(error instanceof Error ? error.message : fallbackError, "post-delete:" + post.id);
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {review}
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
      <section aria-label="首页公告横幅" className="admin-surface overflow-hidden">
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
            {noticeSaving ? <AdminStatus tone="saving">保存中</AdminStatus>
              : noticeState.status === "error" ? <AdminStatus tone="error">保存失败</AdminStatus>
              : isNoticeDirty ? <AdminStatus tone="dirty">待保存</AdminStatus>
              : <AdminStatus tone={noticeState.saved.enabled ? "published" : "draft"}>
                {noticeState.saved.enabled ? "已开启" : "已关闭"}
              </AdminStatus>}
            <Switch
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
              className={cn(adminSecondaryActionClass, "ml-auto")}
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
                      {...fieldFeedback("notice-text", noticeErrors.text)}
                      value={noticeState.draft.text}
                      maxLength={settingsLimits.notice}
                      disabled={noticeSaving}
                      placeholder="例如：新作品《XXX》已上线，欢迎点击观看"
                      onChange={(event) =>
                        noticeDispatch({
                          type: "change",
                          value: { ...noticeState.draft, text: event.target.value },
                        })
                      }
                    />
                    <FieldError id="notice-text" message={noticeErrors.text} />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="notice-href" className="text-xs text-admin-fg-2">
                      跳转链接（可选）
                    </label>
                    <Input
                      id="notice-href"
                      {...fieldFeedback("notice-href", noticeErrors.href)}
                      value={noticeState.draft.href}
                      maxLength={settingsLimits.noticeHref}
                      disabled={noticeSaving}
                      placeholder="/works/...、/news/... 或 https://...；留空为纯文本"
                      onChange={(event) =>
                        noticeDispatch({
                          type: "change",
                          value: { ...noticeState.draft, href: event.target.value },
                        })
                      }
                    />
                    <FieldError id="notice-href" message={noticeErrors.href} />
                  </div>
                </div>

                {/* Live Homepage Banner Preview */}
                <div className="space-y-1.5">
                  <span className="text-xs text-admin-fg-3">前台贴顶横幅预览</span>
                  <div
                    aria-label="公告预览"
                    className="flex min-h-11 items-center justify-center gap-3 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-center text-xs leading-relaxed text-neutral-300 md:text-sm"
                  >
                    <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0 text-white" />
                    <span className={cn("min-w-0 wrap-anywhere", noticeState.draft.href.trim() && "underline decoration-neutral-500 underline-offset-4")}>
                      {noticeState.draft.text.trim() || "公告预览"}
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
                      {...saveShortcut}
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
        <div className="admin-surface p-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={filter}
              aria-label="News 内容列表"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={ADMIN_MORPH_TRANSITION}
              className="admin-list-rows relative"
            >
              <AnimatePresence initial={false}>
                {visiblePosts.map((post) => {
                  const kind = getPostKind(post);
                  const isPending = pendingId === post.id;
                  const isConfirming = confirmDeleteId === post.id;
                  const TypeIcon = kind === "article" ? FileText : MessageCircle;
                  const preview = getAdminPostPreview(post, query);
                  const content = kind === "article" ? post.title?.trim() || "未命名文章" : preview;

                  return (
                    <motion.li
                      key={post.id}
                      aria-busy={isPending}
                      layout="position"
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                      transition={{ layout: ADMIN_SPRING_LAYOUT, ...ADMIN_MORPH_TRANSITION }}
                      className={cn(
                        "grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:gap-x-4 rounded-lg transition-colors hover:bg-admin-raised lg:grid-cols-[2.25rem_minmax(0,1fr)_7rem_5.5rem_6.5rem_auto]",
                        isConfirming && "bg-admin-danger/8 ring-1 ring-admin-danger/30",
                      )}
                    >
                      <span className="row-span-2 grid size-9 place-items-center rounded-lg bg-admin-raised text-admin-fg-3 lg:row-span-1">
                        <TypeIcon aria-hidden="true" className="size-4" />
                        <span className="sr-only">{kind === "article" ? "文章" : "短动态"}</span>
                      </span>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => navigate(`/dashboard/news/${post.id}/edit`)}
                        aria-label={`编辑 ${content}`}
                        title={content}
                        className="col-start-2 row-start-1 min-h-8 min-w-0 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent lg:col-auto lg:row-auto"
                      >
                        <span className="line-clamp-2 text-sm font-medium wrap-anywhere text-admin-fg sm:block sm:truncate">
                          {content}
                        </span>
                        {kind === "article" && preview ? (
                          <span className="mt-0.5 block truncate text-xs text-admin-fg-3">
                            {preview}
                          </span>
                        ) : null}
                      </button>

                      <span className="hidden min-w-0 truncate text-xs text-admin-fg-2 lg:block">
                        {post.tag ? (
                          <span className="inline-block rounded-md bg-admin-raised px-2 py-0.5 font-admin-mono text-xs text-admin-fg-2">
                            {post.tag}
                          </span>
                        ) : (
                          <span className="text-admin-fg-3">—</span>
                        )}
                      </span>

                      <div className="col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 lg:col-auto lg:row-auto">
                        <AdminStatus tone={isPending ? "saving" : post.published ? "published" : "draft"}>
                          {isPending ? "处理中…" : post.published ? "已发布" : "草稿"}
                        </AdminStatus>
                        <time
                          className="shrink-0 font-admin-mono text-xs text-admin-fg-3 tabular-nums lg:hidden"
                          dateTime={post.createdAt}
                        >
                          {formatAdminDate(post.createdAt)}
                        </time>
                        {post.tag ? (
                          <span className="max-w-full truncate rounded-md bg-admin-raised px-1.5 py-0.5 text-xs text-admin-fg-2 lg:hidden">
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

                      <AdminRowActions
                        confirming={isConfirming}
                        disabled={Boolean(pendingId)}
                        label={content}
                        onDelete={() => void deletePost(post)}
                        onCancel={() => setConfirmDeleteId(null)}
                      >
                        {post.published ? (
                          <a
                            href={kind === "article" ? `/news/${post.id}` : "/news"}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`预览 ${content}`}
                            title="在新窗口预览"
                            className={cn(adminIconActionClass, "hidden sm:inline-flex")}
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
                            {post.published ? (
                              <MenuLinkItem
                                href={kind === "article" ? `/news/${post.id}` : "/news"}
                                target="_blank"
                                className="sm:hidden"
                              >
                                <ExternalLink aria-hidden="true" className="size-3.5" />
                                在新窗口预览
                              </MenuLinkItem>
                            ) : null}
                            <MenuItem
                              disabled={Boolean(pendingId)}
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
                              disabled={Boolean(pendingId)}
                              onClick={() => setConfirmDeleteId(post.id)}
                              className="text-admin-danger data-[highlighted]:bg-admin-danger/10 data-[highlighted]:text-admin-danger"
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />
                              删除内容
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
    </div>
  );
}
