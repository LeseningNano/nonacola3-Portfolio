"use client";

import { AdminFormSection } from "@/components/admin/admin-form-section";
import { FieldError, fieldFeedback } from "@/components/admin/editor-feedback";
import { usePostEditor } from "@/components/admin/post-editor";
import { AdminStatus } from "@/components/admin/admin-status";
import { Label } from "@/components/ui/label";
import type { PostItem } from "@/lib/types";

export function ShortPostEditor({ initialPost }: { initialPost?: PostItem }) {
  const { state, dispatch, saving, header, errorFor } = usePostEditor("short", initialPost);

  return (
    <div className="min-w-0 space-y-5">
      {header}

      <div className="grid min-w-0 items-start gap-7 lg:grid-cols-12">
        <fieldset disabled={saving} className="min-w-0 space-y-6 lg:col-span-7">
          <AdminFormSection index="01" title="正文" description="简短记录创作进展、想法或动态">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="short-post-body" className="text-xs text-admin-fg-2">短动态</Label>
                <span className="font-admin-mono text-xs text-admin-fg-3 tabular-nums">{state.body.length} 字</span>
              </div>
              <textarea
                id="short-post-body"
                {...fieldFeedback("short-post-body", errorFor("body"))}
                rows={10}
                value={state.body}
                onChange={(event) => dispatch({ type: "field", field: "body", value: event.target.value })}
                className="min-h-60 w-full rounded-lg border border-input bg-admin-raised px-3.5 py-3 text-base leading-7 text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent"
                placeholder="写下此刻的动态…"
              />
              <FieldError id="short-post-body" message={errorFor("body")} />
            </div>
          </AdminFormSection>
          <AdminFormSection index="02" title="标签" description="可选，用于归类这条动态">
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="short-post-tag" className="text-xs text-admin-fg-2">标签（可选）</Label>
              <input
                id="short-post-tag"
                {...fieldFeedback("short-post-tag", errorFor("tag"))}
                value={state.tag}
                onChange={(event) => dispatch({ type: "field", field: "tag", value: event.target.value })}
                className="h-10 w-full rounded-lg sm:h-9 border border-input bg-admin-raised px-3 text-[13px] text-admin-fg outline-none transition-colors placeholder:text-admin-fg-3 focus-visible:border-admin-accent"
                placeholder="例如：日常"
              />
              <FieldError id="short-post-tag" message={errorFor("tag")} />
            </div>
          </AdminFormSection>
        </fieldset>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
          <div className="admin-surface space-y-3 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-admin-fg-2">首页 News 面板实时预览</h2>
              <AdminStatus tone={state.intendedPublished ? "published" : "draft"}>
                {state.intendedPublished ? "发布后可见" : "草稿隐藏"}
              </AdminStatus>
            </div>
            <div className="rounded-lg border border-white/15 bg-[#0a0a0d] p-4 text-white">
              <p className="font-admin-mono text-[10px] tracking-[0.22em] text-white/45">NEWS FEED</p>
              <div className="mt-2.5 flex items-baseline gap-3 border-t border-white/10 pt-2.5">
                <span className="shrink-0 font-admin-mono text-[11px] text-white/45">TODAY</span>
                <p className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-xs leading-relaxed text-white/85">
                  {state.body.trim() || "在这里输入动态内容，首页右下角 News Feed 将实时预览呈现效果…"}
                </p>
              </div>
              {state.tag.trim() ? (
                <span className="mt-2 inline-block max-w-full [overflow-wrap:anywhere] rounded bg-white/10 px-1.5 py-0.5 font-admin-mono text-[10px] text-white/70">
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
