// 链接或菜单触发器需要和 Button 保持一致外观时使用
export const adminPrimaryActionClass =
  "inline-flex h-[var(--ui-control)] max-sm:h-[var(--ui-touch)] shrink-0 items-center gap-1.5 rounded-lg bg-admin-accent px-3 admin-compact font-medium text-admin-accent-fg transition-[filter,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5";

export const adminSecondaryActionClass =
  "inline-flex h-[var(--ui-control)] max-sm:h-[var(--ui-touch)] shrink-0 items-center gap-1.5 rounded-lg border border-admin-line-strong bg-admin-raised px-3 admin-compact font-medium text-admin-fg transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-admin-panel active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5";

export const adminIconActionClass =
  "inline-flex size-[var(--ui-control)] max-sm:size-[var(--ui-touch)] shrink-0 items-center justify-center rounded-lg text-admin-fg-3 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-admin-raised hover:text-admin-fg active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";
