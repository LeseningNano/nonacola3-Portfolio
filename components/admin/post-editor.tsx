"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import { EyeOff, Save, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { AdminEditorHeader, getEditorStatus } from "@/components/admin/admin-editor-header";
import { useAdminNavigationGuard } from "@/components/admin/admin-shell";
import { useOptionalAdminWorkbench } from "@/components/admin/admin-workbench-context";
import { focusEditorField, saveShortcut, useSaveRequest, useSaveShortcut } from "@/components/admin/editor-feedback";
import { EditorConflict } from "@/components/admin/editor-conflict";
import { useToast } from "@/components/toast";
import { createEditPayload } from "@/lib/admin-edit";
import { EditConflict, readSavedPost, updatePostVisibility } from "@/lib/admin-client";
import { Button } from "@/components/ui/button";
import {
  confirmPostEditorNavigation, createPostChanges, createPostEditorState, createPostPayload, getPostEditorActions,
  reducePostEditorState, validatePostEditor, type PostKind,
} from "@/lib/admin-news";
import type { PostItem } from "@/lib/types";

export function usePostEditor(kind: PostKind, initialPost?: PostItem) {
  const router = useRouter();
  const workbench = useOptionalAdminWorkbench();
  const setViewDirty = workbench?.setViewDirty;
  const toast = useToast();
  const runSave = useSaveRequest();
  const [state, dispatch] = useReducer(reducePostEditorState, initialPost, (post) => createPostEditorState(kind, post));
  const [submitted, setSubmitted] = useState(false);
  const [savedPost, setSavedPost] = useState(initialPost);
  const [conflict, setConflict] = useState<PostItem | null>(null);
  const validation = submitted ? validatePostEditor(state) : null;
  const isDirty = state.title !== state.baseline.title || state.body !== state.baseline.body || state.tag !== state.baseline.tag;
  const saving = state.status === "saving";
  const confirmNavigation = useCallback(
    () => confirmPostEditorNavigation(isDirty, () => window.confirm("有尚未保存的更改，确定要离开吗？")),
    [isDirty],
  );
  const { allowNextHistoryPop } = useAdminNavigationGuard(confirmNavigation, isDirty);
  useEffect(() => {
    setViewDirty?.(isDirty);
    return () => setViewDirty?.(false);
  }, [isDirty, setViewDirty]);

  function leaveEditor() {
    if (workbench) return workbench.navigate("/dashboard/news");
    if (!confirmNavigation()) return;
    allowNextHistoryPop();
    router.back();
  }

  async function submit(published: boolean) {
    if (initialPost && !isDirty) return updatePostVisibility(initialPost.id, published);
    const response = await fetch(initialPost ? `/api/posts/${initialPost.id}` : "/api/posts", {
      method: initialPost ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(savedPost
        ? createEditPayload(createPostChanges(state, published), savedPost)
        : createPostPayload(state, published)),
    });
    return readSavedPost(response, initialPost?.id);
  }

  const unchanged = Boolean(initialPost && !isDirty);
  function save(published: boolean) {
    if (saving || (unchanged && published === state.intendedPublished)) return;
    const result = validatePostEditor(state);
    if (!result.ok) {
      setSubmitted(true);
      focusEditorField(`${kind === "article" ? "article" : "short-post"}-${result.field}`);
      return;
    }

    return runSave(async (isCurrent) => {
      toast.dismiss("post-save");
      dispatch({ type: "save-start", published });
      try {
        const saved = await submit(published);
        workbench?.upsertPost(saved);
        if (!isCurrent()) return;
        setSavedPost(saved);
        dispatch({ type: "save-success", post: saved });
        setViewDirty?.(false);
        toast.success(saved.published ? (state.intendedPublished ? "更改已保存" : "内容已发布") : "草稿已保存", "post-save");
        if (!initialPost) {
          const href = `/dashboard/news/${saved.id}/edit`;
          if (workbench) workbench.navigate(href, { replace: true, bypassGuard: true });
          else router.replace(href);
        }
      } catch (error) {
        if (!isCurrent()) return;
        const message = error instanceof Error ? error.message : "保存失败，请稍后重试。";
        dispatch({ type: "save-error", message });
        if (error instanceof EditConflict && "body" in error.current) setConflict(error.current);
        else toast.error(message, "post-save");
      }
    });
  }

  // A keyboard save must not publish a draft or take a live post offline.
  useSaveShortcut(() => { if (isDirty) void save(state.intendedPublished); });

  function errorFor(field: "title" | "body" | "tag") {
    return validation && !validation.ok && validation.field === field ? validation.message : undefined;
  }

  const actions = getPostEditorActions(state.intendedPublished);
  const title = kind === "article"
    ? initialPost ? state.title.trim() || "未命名文章" : "新建文章"
    : initialPost ? "编辑短动态" : "新建短动态";

  const header = (
    <>
      <AdminEditorHeader
        section="NEWS"
        title={title}
        status={getEditorStatus(state.status, isDirty, !initialPost)}
        saving={saving}
        onBack={leaveEditor}
      >
        <Button type="button" variant="outline" disabled={saving || (unchanged && !state.intendedPublished)} onClick={() => void save(actions.secondary.published)}
          {...(!state.intendedPublished ? saveShortcut : {})}>
          {state.intendedPublished ? <EyeOff aria-hidden="true" /> : <Save aria-hidden="true" />}
          {actions.secondary.label}
        </Button>
        <Button type="button" disabled={saving || (unchanged && state.intendedPublished)} onClick={() => void save(actions.primary.published)}
          {...(state.intendedPublished ? saveShortcut : {})}>
          {state.intendedPublished ? <Save aria-hidden="true" /> : <Send aria-hidden="true" />}
          {actions.primary.label}
        </Button>
      </AdminEditorHeader>
      {conflict ? (
        <EditorConflict
          base={state.baseline}
          mine={{ title: state.title, body: state.body, tag: state.tag, intendedPublished: state.intendedPublished }}
          latest={createPostEditorState(kind, conflict).baseline}
          onCancel={() => setConflict(null)}
          onApply={(fields) => {
            setSavedPost(conflict);
            workbench?.upsertPost(conflict);
            dispatch({ type: "merge", post: conflict, fields });
            setConflict(null);
          }}
        />
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-lg border border-admin-danger/30 bg-admin-danger/10 px-4 py-3 text-sm text-admin-danger">
          {state.error}
        </p>
      ) : null}
    </>
  );
  return { state, dispatch, saving, header, errorFor };
}
