import type { ReactNode } from "react";

export function AdminToolbar({ filters, search, actions }: { filters: ReactNode; search?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="admin-surface @container flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl p-2">
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{filters}</div>
      {search || actions ? (
        <div className={actions
          ? "flex w-full min-w-0 flex-wrap items-center gap-2 @min-[48rem]:w-auto"
          : "w-full min-w-0 @min-[32rem]:w-64"}>
          {search ? <div className="min-w-0 flex-[1_1_14rem] @min-[48rem]:w-64">{search}</div> : null}
          {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
