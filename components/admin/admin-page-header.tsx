import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

export type AdminPageHeaderProps = {
  title: string;
  subtitle: string;
  meta?: ReactNode;
  description?: string;
  actions?: ReactNode;
  back?: { href: string; label: string; onClick?: () => void };
};

export function AdminPageHeader({ title, subtitle, meta, description, actions, back }: AdminPageHeaderProps) {
  return (
    <header className="flex min-w-0 flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {back ? (
          back.onClick ? (
            <button
              type="button"
              onClick={back.onClick}
              className="admin-compact inline-flex min-h-8 items-center gap-1.5 rounded-lg max-sm:min-h-[var(--ui-touch)] text-admin-fg-2 transition-colors hover:text-admin-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />{back.label}
            </button>
          ) : (
            <Link href={back.href} className="admin-compact inline-flex min-h-8 items-center gap-1.5 rounded-lg max-sm:min-h-[var(--ui-touch)] text-admin-fg-2 transition-colors hover:text-admin-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent">
              <ArrowLeft aria-hidden="true" className="size-3.5" />{back.label}
            </Link>
          )
        ) : null}
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 aria-label={subtitle} className="font-pixel text-[length:var(--ui-title)] leading-none tracking-wide text-admin-fg">{title}</h1>
          <span aria-hidden="true" className="text-sm font-medium text-admin-fg-2">{subtitle}</span>
        </div>
        {meta ? <p className="font-admin-mono text-xs text-admin-fg-3 tabular-nums">{meta}</p> : null}
        {description ? <p className="text-xs text-admin-fg-3">{description}</p> : null}
      </div>
      {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0 max-sm:[&>:is(button,a)]:justify-center max-sm:[&>:is(button,a)]:gap-1 max-sm:[&>:is(button,a)]:px-2 max-sm:[&>:is(button,a):not(:only-child)]:grow">{actions}</div> : null}
    </header>
  );
}
