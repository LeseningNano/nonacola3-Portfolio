"use client";

import { AdminFormSection } from "@/components/admin/admin-form-section";
import { FieldError, fieldFeedback } from "@/components/admin/editor-feedback";
import { usePostEditor } from "@/components/admin/post-editor";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Label } from "@/components/ui/label";
import type { PostItem } from "@/lib/types";

export function ArticleEditor({ initialPost }: { initialPost?: PostItem }) {
  const { state, dispatch, saving, header, errorFor } = usePostEditor("article", initialPost);

  return (
    <div className="min-w-0 space-y-5">
      {header}

      <fieldset disabled={saving} className="min-w-0 space-y-6">
        <div className="space-y-3">
          <Label htmlFor="article-title" className="sr-only">标题</Label>
          <input
            id="article-title"
            {...fieldFeedback("article-title", errorFor("title"))}
            value={state.title}
            onChange={(event) => dispatch({ type: "field", field: "title", value: event.target.value })}
            className="h-12 w-full border-0 border-b border-admin-line bg-transparent px-0 text-[1.5rem] font-medium text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent"
            placeholder="文章标题"
          />
          <FieldError id="article-title" message={errorFor("title")} />
          <div className="flex max-w-xs items-center gap-3">
            <Label htmlFor="article-tag" className="shrink-0 text-xs text-admin-fg-2">标签</Label>
            <input
              id="article-tag"
              {...fieldFeedback("article-tag", errorFor("tag"))}
              value={state.tag}
              onChange={(event) => dispatch({ type: "field", field: "tag", value: event.target.value })}
              className={inputClassName}
              placeholder="可选，例如：创作笔记"
            />
          </div>
          <FieldError id="article-tag" message={errorFor("tag")} />
        </div>

        <AdminFormSection index="01" title="正文与预览" description="预览沿用公开页面的渲染方式">
          <div className="flex items-center justify-between gap-2">
            <Label id="article-editor-label" htmlFor="article-body" className="text-xs text-admin-fg-2">正文（Markdown）</Label>
            <span className="font-admin-mono text-xs text-admin-fg-3 tabular-nums">{state.body.length} 字</span>
          </div>
          <FieldError id="article-body" message={errorFor("body")} />
          <MarkdownEditor
            value={state.body}
            onChange={(value) => dispatch({ type: "field", field: "body", value })}
            textareaProps={{
              id: "article-body",
              ...fieldFeedback("article-body", errorFor("body")),
              rows: 20,
              placeholder: "使用 Markdown 撰写正文…",
              "aria-labelledby": "article-editor-label",
            }}
          />
        </AdminFormSection>
      </fieldset>
    </div>
  );
}

const inputClassName =
  "h-10 w-full min-w-0 rounded-sm sm:h-9 border border-input bg-admin-raised px-2.5 text-[13px] text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent";
