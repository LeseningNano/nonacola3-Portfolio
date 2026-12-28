"use client";

import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { ExternalLink, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAdminNavigationGuard } from "@/components/admin/admin-shell";
import { useOptionalAdminWorkbench } from "@/components/admin/admin-workbench-context";
import { AdminEditorHeader, getEditorStatus } from "@/components/admin/admin-editor-header";
import { EditorConflict } from "@/components/admin/editor-conflict";
import { EditConflict, readSavedWork } from "@/lib/admin-client";
import { createEditPayload } from "@/lib/admin-edit";
import { AdminFormSection } from "@/components/admin/admin-form-section";
import { FieldError, fieldFeedback, focusEditorField, saveShortcut, useSaveRequest, useSaveShortcut } from "@/components/admin/editor-feedback";
import { hasUploadingImage, uploadingImageMessage, workLimits } from "@/lib/editor-validation";
import { loadWorkDraft, storeWorkDraft } from "@/lib/work-draft";
import { MediaField } from "@/components/admin/media-field";
import { WorkCardPreview } from "@/components/admin/work-card-preview";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import {
  createWorkFormState,
  createWorkChanges,
  createWorkPayload,
  confirmWorkEditorNavigation,
  reduceWorkEditorState,
  formsMatch,
  validateWorkEditor,
  type WorkFieldErrors,
  type WorkFormState,
} from "@/lib/admin-works";
import type { Video } from "@/lib/types";

export function WorkEditor({
  mode,
  initialWork,
}: {
  mode: "create" | "edit";
  initialWork?: Video;
}) {
  const router = useRouter();
  const workbench = useOptionalAdminWorkbench();
  const toast = useToast();
  const [savedWork, setSavedWork] = useState(initialWork);
  const [conflict, setConflict] = useState<Video | null>(null);
  const workId = savedWork?.id ?? null;
  const [hasDraft, setHasDraft] = useState(false);
  const setViewDirty = workbench?.setViewDirty;
  const runSave = useSaveRequest();
  const [submitted, setSubmitted] = useState(false);
  const [state, dispatch] = useReducer(
    reduceWorkEditorState,
    initialWork,
    (work): ReturnType<typeof createInitialState> => createInitialState(work),
  );
  const isDirty = !formsMatch(state.form, state.baseline);
  const errors = useMemo(() => submitted ? validateWorkEditor(state.form) : {}, [submitted, state.form]);
  const saving = state.status === "saving";
  useEffect(() => {
    if (workId) return;
    const frame = requestAnimationFrame(() => {
      const draft = loadWorkDraft();
      if (!draft) return;
      setHasDraft(true);
      dispatch({ type: "restore-draft", form: draft });
    });
    return () => cancelAnimationFrame(frame);
  }, [workId]);
  const confirmNavigation = useCallback(
    () => confirmWorkEditorNavigation(isDirty, () => window.confirm("有尚未保存的更改，确定要离开吗？")),
    [isDirty],
  );

  const { allowNextHistoryPop, navigateAfterRelease } = useAdminNavigationGuard(confirmNavigation, isDirty);

  useEffect(() => {
    setViewDirty?.(isDirty);
    return () => setViewDirty?.(false);
  }, [isDirty, setViewDirty]);

  function setField<Field extends keyof WorkFormState>(field: Field, value: WorkFormState[Field]) {
    dispatch({ type: "field", field, value } as Parameters<typeof reduceWorkEditorState>[1]);
  }

  function leaveEditor() {
    if (workbench) {
      workbench.navigate("/dashboard/works");
      return;
    }
    if (!confirmNavigation()) return;
    allowNextHistoryPop();
    router.back();
  }

  function saveDraft() {
    if (workId || saving || !isDirty) return;
    if (hasUploadingImage(state.form.description)) {
      toast.error(uploadingImageMessage, "work-save");
      return;
    }
    if (!storeWorkDraft(state.form)) {
      toast.error("浏览器无法暂存草稿，请检查存储权限或可用空间。", "work-save");
      return;
    }
    dispatch({ type: "draft", form: state.form });
    setHasDraft(true);
    setViewDirty?.(false);
    toast.success("已暂存在当前标签页，作品尚未发布", "work-save");
  }

  function clearDraft() {
    workbench?.requestDiscard({
      title: "清空这份暂存作品？",
      description: "当前输入和本标签页中的暂存内容都会清除。媒体库文件将保留。",
      confirmLabel: "清空草稿",
      proceed: () => {
        if (!storeWorkDraft(null)) {
          toast.error("清除暂存失败，请检查浏览器存储权限。", "work-save");
          return;
        }
        dispatch({ type: "draft", form: createWorkFormState() });
        setHasDraft(false);
        toast.success("暂存草稿已清空", "work-save");
        setSubmitted(false);
        focusEditorField("work-title");
      },
    });
  }

  function save(returnAfterSave: boolean) {
    if (saving) return;
    if (workId && !isDirty) {
      if (returnAfterSave) leaveEditor();
      return;
    }
    const invalid = validateWorkEditor(state.form);
    const first = Object.keys(invalid)[0] as keyof WorkFieldErrors | undefined;
    if (first) {
      setSubmitted(true);
      const media = { embedUrl: "work-video", thumbnail: "work-thumbnail-field" };
      focusEditorField(first === "embedUrl" || first === "thumbnail" ? media[first] : `work-${first}`);
      return;
    }
    return runSave(async (isCurrent) => {
      toast.dismiss("work-save");
      dispatch({ type: "save-start" });
      try {
        const response = await fetch(workId ? `/api/videos/${workId}` : "/api/videos", {
          method: workId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(savedWork
            ? createEditPayload(createWorkChanges(state.form, state.baseline), savedWork)
            : createWorkPayload(state.form)),
        });
        const saved = await readSavedWork(response, workId);
        workbench?.upsertWork(saved);
        if (!isCurrent()) return;
        if (!workId && hasDraft && !storeWorkDraft(null)) toast.error("作品已发布，但浏览器中的暂存未清除。");
        const finishSave = () => {
          dispatch({ type: "save-success", form: createWorkFormState(saved) });
          setSavedWork(saved);
          setViewDirty?.(false);
          toast.success(workId ? "作品已保存" : "作品已发布", "work-save");
          if (returnAfterSave) {
            if (workbench) workbench.navigate("/dashboard/works", { bypassGuard: true });
            else router.push("/dashboard/works");
          } else if (!workId) {
            const href = `/dashboard/works/${saved.id}/edit`;
            if (workbench) workbench.navigate(href, { replace: true, bypassGuard: true });
            else router.replace(href);
          }
        };
        if (returnAfterSave && !workbench) navigateAfterRelease(finishSave);
        else finishSave();
      } catch (error) {
        if (!isCurrent()) return;
        const message = error instanceof Error ? error.message : "保存失败，请稍后重试。";
        dispatch({ type: "save-error", message });
        if (error instanceof EditConflict && "embedUrl" in error.current) setConflict(error.current);
        else toast.error(message, "work-save");
      }
    });
  }

  useSaveShortcut(() => {
    if (workId && isDirty) void save(false);
    else if (!workId) saveDraft();
  });
  const statusText = hasDraft && !workId && state.status === "clean"
    ? { tone: "draft" as const, label: "已暂存 · 未发布" }
    : getEditorStatus(state.status, isDirty, !workId);

  return (
    <div className="min-w-0">
      <AdminEditorHeader
        section="WORKS"
        title={mode === "create" && !workId ? "新建作品" : state.form.title.trim() || "未命名作品"}
        status={statusText}
        saving={saving}
        onBack={leaveEditor}
      >
        {workId ? (
          <Button
            type="button"
            variant="ghost"
            aria-label="查看公开页面"
            title="查看公开页面"
            onClick={() => window.open(`/works/${workId}`, "_blank", "noopener,noreferrer")}
            className="w-9 px-0 text-admin-fg-2 max-sm:w-[var(--ui-touch)] lg:w-auto lg:px-3"
          >
            <ExternalLink aria-hidden="true" className="size-4 lg:size-3.5" />
            <span className="hidden lg:inline">查看公开页面</span>
          </Button>
        ) : (
          <Button type="button" variant="ghost" disabled={saving || !isDirty} onClick={saveDraft} {...saveShortcut}
            title="仅暂存在本标签页 (Ctrl / ⌘ + S)" className="max-sm:px-1.5">
            暂存草稿
          </Button>
        )}
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save(true)}>
          {workId ? "保存并返回" : "发布并返回"}
        </Button>
        <Button type="button" disabled={saving || Boolean(workId && !isDirty)} onClick={() => void save(false)} {...(workId ? saveShortcut : {})}>
          <Save aria-hidden="true" className="max-sm:hidden" /> {saving ? "保存中…" : workId ? "保存更改" : "发布作品"}
        </Button>
      </AdminEditorHeader>
      {conflict ? (
        <EditorConflict
          base={state.baseline}
          mine={state.form}
          latest={createWorkFormState(conflict)}
          onCancel={() => setConflict(null)}
          onApply={(form) => {
            setSavedWork(conflict);
            workbench?.upsertWork(conflict);
            dispatch({ type: "merge", form, baseline: createWorkFormState(conflict) });
            setConflict(null);
          }}
        />
      ) : null}

      <div className="space-y-6 pt-6">
        {state.error ? <p role="alert" className="rounded-lg border border-admin-danger/30 bg-admin-danger/10 px-4 py-3 text-sm text-admin-danger">{state.error}</p> : null}

        <div className="grid min-w-0 items-start gap-7 lg:grid-cols-12">
          <fieldset disabled={saving} className="min-w-0 space-y-6 lg:col-span-8">
            <AdminFormSection index="01" title="基本信息" description={workId ? undefined : "草稿仅保留在当前标签页，发布或退出登录时清除。"}>
              {!workId && hasDraft ? (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-admin-panel px-3 py-2 text-xs text-admin-fg-2">
                  {isDirty ? "有更改尚未暂存" : "正在编辑本标签页的草稿"}
                  <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={clearDraft}>清空重写</Button>
                </div>
              ) : null}
              <Field label="标题" htmlFor="work-title" error={errors.title}>
                <Input id="work-title" {...fieldFeedback("work-title", errors.title)} required value={state.form.title} onChange={(event) => setField("title", event.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="分类" htmlFor="work-category" error={errors.category}>
                  <Input id="work-category" {...fieldFeedback("work-category", errors.category)} required value={state.form.category} onChange={(event) => setField("category", event.target.value)} />
                </Field>
                <Field label="日期" htmlFor="work-date" error={errors.date}>
                  <Input id="work-date" {...fieldFeedback("work-date", errors.date)} type="date" value={state.form.date} onChange={(event) => setField("date", event.target.value)} className="font-admin-mono" />
                </Field>
              </div>
              <div className="flex min-h-[var(--ui-touch)] items-center justify-between gap-4 rounded-lg bg-admin-panel px-3">
                <Label htmlFor="work-featured" className="text-[13px] text-admin-fg">精选作品</Label>
                <Switch id="work-featured" checked={state.form.featured} onCheckedChange={(checked) => setField("featured", checked)} />
              </div>
            </AdminFormSection>

            <AdminFormSection index="02" title="媒体" description="公开页面使用的视频与封面">
              <MediaField id="work-video" error={errors.embedUrl} label="作品视频" kind="video" allowEmbed value={state.form.embedUrl} onChange={(url) => setField("embedUrl", url)} />
              <MediaField id="work-thumbnail-field" error={errors.thumbnail} label="缩略图" kind="image" optional value={state.form.thumbnail} onChange={(url) => setField("thumbnail", url)} />
            </AdminFormSection>

            <AdminFormSection index="03" title="卡片信息" description="用于 Works 页面和快速浏览">
              <Field label="卡片摘要" htmlFor="work-summary" error={errors.summary} hint={`${state.form.summary.length} / ${workLimits.summary}`}>
                <textarea id="work-summary" {...fieldFeedback("work-summary", errors.summary)} rows={3} value={state.form.summary} onChange={(event) => setField("summary", event.target.value)} className={textareaClassName} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="职责" htmlFor="work-role" error={errors.role}>
                  <Input id="work-role" {...fieldFeedback("work-role", errors.role)} value={state.form.role} onChange={(event) => setField("role", event.target.value)} />
                </Field>
                <Field label="工具" htmlFor="work-tools" error={errors.tools}>
                  <Input id="work-tools" {...fieldFeedback("work-tools", errors.tools)} value={state.form.tools} onChange={(event) => setField("tools", event.target.value)} />
                </Field>
              </div>
            </AdminFormSection>

            <AdminFormSection index="04" title="Case Study" description="作品详情页的 Markdown 内容，预览沿用公开页面的渲染方式">
              <Field label="详细说明" htmlFor="work-description" error={errors.description} hint={`${state.form.description.length} / ${workLimits.description}`}>
                <MarkdownEditor
                  value={state.form.description}
                  onChange={(value) => setField("description", value)}
                  textareaProps={{ id: "work-description", rows: 14, ...fieldFeedback("work-description", errors.description) }}
                />
              </Field>
            </AdminFormSection>
          </fieldset>

          <div className="min-w-0 lg:sticky lg:top-24 lg:col-span-4">
            <details open className="admin-surface admin-panel-body min-w-0">
              <summary className="cursor-pointer text-sm font-medium text-admin-fg">实时卡片预览</summary>
              <div className="pt-4">
                <WorkCardPreview value={state.form} />
              </div>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}

function createInitialState(work?: Video) {
  const form = createWorkFormState(work);
  return { form, baseline: { ...form }, status: "clean" as const, error: null };
}

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-xs text-admin-fg-2">{label}</Label>
        {hint ? <span className="font-admin-mono text-xs text-admin-fg-3">{hint}</span> : null}
      </div>
      <FieldError id={htmlFor} message={error} />
      {children}
    </div>
  );
}

const textareaClassName =
  "w-full rounded-lg border border-input bg-admin-raised px-3 py-2 text-sm text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent";
