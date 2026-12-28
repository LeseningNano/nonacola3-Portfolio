import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function AdminEmptyState({ icon: Icon, title, description, action }: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-surface flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Icon aria-hidden="true" className="size-6 text-admin-fg-3" />
      <p className="line-clamp-3 max-w-full text-sm wrap-anywhere text-admin-fg" title={title}>{title}</p>
      {description ? <p className="max-w-sm text-xs leading-5 text-admin-fg-3">{description}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
