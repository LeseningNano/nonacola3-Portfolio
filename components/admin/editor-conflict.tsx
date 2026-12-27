"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { compareEditorText, editorConflicts, mergeEditorValues } from "@/lib/admin-edit";

const labels: Record<string, string> = {
  title: "标题", body: "正文", tag: "标签", description: "详细说明", category: "分类",
  summary: "卡片摘要", embedUrl: "作品视频", thumbnail: "缩略图", tools: "工具",
  role: "职责", date: "日期", featured: "精选作品",
  videoUrl: "首页背景视频", posterUrl: "封面", url: "Showreel 视频", videoType: "视频来源",
  duration: "视频时长", enabled: "启用公告", text: "公告内容", href: "公告链接",
};

type Values = Record<string, string | number | boolean>;

function ComparisonText({ value, other }: { value: string; other: string }) {
  const container = useRef<HTMLSpanElement>(null);
  const { before, changed, after } = useMemo(() => compareEditorText(value, other), [value, other]);
  useLayoutEffect(() => {
    const panel = container.current;
    const mark = panel?.querySelector("mark");
    if (!panel || !mark) return;
    const locate = () => {
      const lineHeight = parseFloat(getComputedStyle(panel).lineHeight);
      panel.scrollTop = Math.max(0, Math.floor(mark.offsetTop / lineHeight) - 2) * lineHeight;
    };
    locate();
    const observer = new ResizeObserver(locate);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [before, changed, after]);
  return (
    <span ref={container} className="relative max-h-48 overflow-y-auto text-sm leading-6 whitespace-pre-wrap text-admin-fg-2 [overflow-wrap:anywhere]">
      {before}<mark className="bg-admin-accent/20 text-admin-fg empty:border-l-2 empty:border-admin-accent">{changed}</mark>{after}
      {!value && "（空）"}
    </span>
  );
}

export function EditorConflict<T extends Values>({ base, mine, latest, onApply, onCancel }: {
  base: T;
  mine: T;
  latest: T;
  onApply: (merged: T) => void;
  onCancel: () => void;
}) {
  const fields = editorConflicts(base, mine, latest);
  const [choices, setChoices] = useState<Record<string, "mine" | "latest">>({});

  function apply() {
    const useLatest = new Set(fields.filter((field) => choices[field] === "latest"));
    onApply(mergeEditorValues(base, mine, latest, useLatest));
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 bg-admin-panel text-admin-fg ring-admin-line sm:max-w-2xl">
        <DialogHeader className="pr-7">
          <DialogTitle>其他页面也修改了这条内容</DialogTitle>
          <DialogDescription className="text-admin-fg-2">
            选择每项要保留的版本。其余更改会自动合并，回到编辑器后再保存。
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-1">
          {fields.map((field) => (
            <fieldset className="min-w-0" key={field}>
              <legend className="mb-2 text-sm font-medium">{labels[field] ?? field}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["mine", "latest"] as const).map((side) => (
                  <label key={side} className="flex min-w-0 cursor-pointer flex-col gap-2 rounded-lg border border-admin-line-strong p-3 has-checked:border-admin-accent has-checked:bg-admin-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-admin-accent">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <input type="radio" name={field} value={side} aria-label={side === "mine" ? "我的修改" : "已保存的版本"} checked={choices[field] === side}
                        onChange={() => setChoices((current) => ({ ...current, [field]: side }))}
                        className="size-4 shrink-0 accent-admin-accent" />
                      {side === "mine" ? "我的修改" : "已保存的版本"}
                    </span>
                    <ComparisonText
                      value={String((side === "mine" ? mine : latest)[field])}
                      other={String((side === "mine" ? latest : mine)[field])}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <DialogFooter className="flex-row border-admin-line bg-admin-raised/50 max-sm:[&>button]:h-[var(--ui-touch)] max-sm:[&>button]:flex-1">
          <Button type="button" variant="outline" onClick={onCancel}>取消</Button>
          <Button type="button" disabled={fields.some((field) => !choices[field])} onClick={apply}>应用选择</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
