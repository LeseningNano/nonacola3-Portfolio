import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { AdminStatus, type AdminStatusTone } from "@/components/admin/admin-status";
import { Button } from "@/components/ui/button";

export type AdminEditorStatus = { tone: AdminStatusTone; label: string };

export function AdminEditorHeader({
  section,
  title,
  status,
  saving,
  onBack,
  children,
}: {
  section: "WORKS" | "NEWS";
  title: ReactNode;
  status: AdminEditorStatus;
  saving?: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <header className="admin-surface sticky top-14 z-20 flex flex-col gap-2 p-3 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 md:top-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button type="button" variant="ghost" size="icon" disabled={saving} onClick={onBack} aria-label="返回" title="返回" className="size-[var(--ui-touch)] shrink-0 text-admin-fg-2 sm:size-9">
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-admin-fg">
            <span className="mr-1.5 font-admin-mono text-xs font-normal text-admin-fg-3">{section} /</span>
            {title}
          </p>
          <div aria-live="polite"><AdminStatus tone={status.tone}>{status.label}</AdminStatus></div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 max-sm:[&>button]:h-[var(--ui-touch)] max-sm:[&>button:not([aria-label])]:flex-1 sm:[&>button]:h-9">{children}</div>
    </header>
  );
}

// 编辑器共用的保存状态映射
export function getEditorStatus(status: "clean" | "dirty" | "saving" | "saved" | "error", isDirty: boolean, isNew = false): AdminEditorStatus {
  if (status === "saving") return { tone: "saving", label: "保存中…" };
  if (status === "error") return { tone: "error", label: "保存失败" };
  if (isDirty) return { tone: "dirty", label: "有未保存更改" };
  if (status === "saved") return { tone: "saved", label: "已保存" };
  if (isNew) return { tone: "ordinary", label: "尚未保存" };
  return { tone: "ordinary", label: "所有更改已保存" };
}
