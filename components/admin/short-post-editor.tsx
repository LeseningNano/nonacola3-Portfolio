"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { EyeOff, Save, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAdminNavigationGuard } from "@/components/admin/admin-shell";
import { useOptionalAdminWorkbench } from "@/components/admin/admin-workbench-context";
import { AdminEditorHeader, getEditorStatus } from "@/components/admin/admin-editor-header";
import { AdminFormSection } from "@/components/admin/admin-form-section";
import { AdminStatus } from "@/components/admin/admin-status";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast";
import {
  confirmPostEditorNavigation,
  createPostEditorState,
  createPostPayload,
  getPostEditorActions,
  reducePostEditorState,
  validatePostEditor,
} from "@/lib/admin-news";
import type { PostItem } from "@/lib/types";

const fallbackError = "保存失败，请稍后重试。";

export function ShortPostEditor({ initialPost }: { initialPost?: PostItem }) {
  const router = useRouter();
  const workbench = useOptionalAdminWorkbench();
  const { error: toastError, success: toastSuccess } = useToast();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const [state, dispatch] = useReducer(
    reducePostEditorState,
    initialPost,
    (post) => createPostEditorState("short", post),
  );
  const isDirty = useMemo(
    () => JSON.stringify({
      title: state.title,
      body: state.body,
      tag: state.tag,
      intendedPublished: state.intendedPublished,
    }) !== JSON.stringify(state.baseline),
    [state],
  );
  const saving = state.status === "saving";
  const statusText = saving
    ? "保存中…"
    : state.status === "saved"
      ? "已保存"
      : state.status === "error"
        ? "保存失败"
        : isDirty
          ? "有未保存的更改"
          : "所有更改已保存";
  const actions = getPostEditorActions(state.intendedPublished);
  const confirmNavigation = useCallback(
    () => confirmPostEditorNavigation(isDirty, () => window.confirm("有尚未保存的更改，确定要离开吗？")),
    [isDirty],
  );

  const { allowNextHistoryPop } = useAdminNavigationGuard(confirmNavigation, isDirty);

  useEffect(() => {
    workbench?.setViewDirty(isDirty);
    return () => workbench?.setViewDirty(false);
  }, [isDirty, workbench]);

  function leaveEditor() {
    if (workbench) {
      workbench.navigate("/dashboard/news");
      return;
    }
    if (!confirmNavigation()) return;
    allowNextHistoryPop();
    router.back();
  }

  async function save(published: boolean) {
    const validation = validatePostEditor(state);
    if (!validation.ok) {
      setAnnouncement(validation.message);
      bodyRef.current?.focus();
      return;
    }

    dispatch({ type: "save-start", published });
    setAnnouncement("");
    const endpoint = initialPost ? `/api/posts/${initialPost.id}` : "/api/posts";
    const method = initialPost ? "PUT" : "POST";

    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createPostPayload(state, published)),
      });
      const result = (await response.json()) as PostItem | { error?: unknown };
      if (!response.ok) {
        throw new Error(
          "error" in result && typeof result.error === "string" && result.error
            ? result.error
            : fallbackError,
        );
      }

      const saved = result as PostItem;
      dispatch({ type: "save-success" });
      workbench?.upsertPost(saved);
      workbench?.setViewDirty(false);
      setAnnouncement("内容已保存");
      toastSuccess("内容已保存");
      if (!initialPost) {
        if (workbench) workbench.navigate(`/dashboard/news/${saved.id}/edit`, { replace: true, bypassGuard: true });
        else router.replace(`/dashboard/news/${saved.id}/edit`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : fallbackError;
      dispatch({ type: "save-error", message });
      setAnnouncement(message);
      toastError(message);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      <AdminEditorHeader
        section="NEWS"
        title={initialPost ? "编辑短动态" : "新建短动态"}
        status={getEditorStatus(state.status, isDirty)}
        onBack={leaveEditor}
      >
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save(actions.secondary.published)}>
          {state.intendedPublished ? <EyeOff aria-hidden="true" /> : <Save aria-hidden="true" />}
          {actions.secondary.label}
        </Button>
        <Button type="button" disabled={saving} onClick={() => void save(actions.primary.published)}>
          {state.intendedPublished ? <Save aria-hidden="true" /> : <Send aria-hidden="true" />}
          {actions.primary.label}
        </Button>
      </AdminEditorHeader>

      <p className="sr-only" role="status" aria-live="polite">{announcement || statusText}</p>
      {state.error ? <p role="alert" className="rounded-sm border border-admin-danger/30 bg-admin-danger/10 px-4 py-3 text-sm text-admin-danger">{state.error}</p> : null}

      <div className="grid min-w-0 items-start gap-7 lg:grid-cols-12">
        <fieldset disabled={saving} className="min-w-0 space-y-6 lg:col-span-7">
          <AdminFormSection index="01" title="正文" description="简短记录创作进展、想法或动态">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="short-post-body" className="text-xs text-admin-fg-2">短动态</Label>
                <span className="font-admin-mono text-xs text-admin-fg-3 tabular-nums" aria-live="polite">{state.body.length} 字</span>
              </div>
              <textarea
                ref={bodyRef}
                id="short-post-body"
                rows={10}
                value={state.body}
                onChange={(event) => dispatch({ type: "field", field: "body", value: event.target.value })}
                className="min-h-60 w-full rounded-lg border border-input bg-admin-raised px-3.5 py-3 text-base leading-7 text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent"
                placeholder="写下此刻的动态…"
              />
            </div>
          </AdminFormSection>
          <AdminFormSection index="02" title="标签" description="可选，用于归类这条动态">
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="short-post-tag" className="text-xs text-admin-fg-2">标签（可选）</Label>
              <input
                id="short-post-tag"
                value={state.tag}
                onChange={(event) => dispatch({ type: "field", field: "tag", value: event.target.value })}
                className="h-9 w-full rounded-lg border border-input bg-admin-raised px-3 text-[13px] text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent"
                placeholder="例如：日常"
              />
            </div>
          </AdminFormSection>
        </fieldset>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
          <div className="admin-surface space-y-3 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-admin-fg-2">首页 News 面板实时预览</h2>
              <AdminStatus tone={state.intendedPublished ? "published" : "draft"}>
                {state.intendedPublished ? "发布后可见" : "草稿隐藏"}
              </AdminStatus>
            </div>
            <div className="rounded-lg border border-white/15 bg-[#0a0a0d] p-4 text-white">
              <p className="font-admin-mono text-[10px] tracking-[0.22em] text-white/45">NEWS FEED</p>
              <div className="mt-2.5 flex items-baseline gap-3 border-t border-white/10 pt-2.5">
                <span className="shrink-0 font-admin-mono text-[11px] text-white/45">TODAY</span>
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-white/85">
                  {state.body.trim() || "在这里输入动态内容，首页右下角 News Feed 将实时预览呈现效果…"}
                </p>
              </div>
              {state.tag.trim() ? (
                <span className="mt-2 inline-block rounded bg-white/10 px-1.5 py-0.5 font-admin-mono text-[10px] text-white/70">
                  #{state.tag.trim()}
                </span>
              ) : null}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
