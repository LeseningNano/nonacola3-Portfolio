"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { ADMIN_SPRING, AdminRollingNumber } from "@/components/admin/admin-motion";
import { cn } from "@/lib/utils";

export type AdminFilterOption<T extends string> = { value: T; label: string; count?: number };

export function AdminFilterGroup<T extends string>({ label, value, options, onChange, disabled = false }: {
  label: string;
  value: T;
  options: Array<AdminFilterOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const groupId = useId();

  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-[13px] transition-[color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent disabled:pointer-events-none disabled:opacity-50",
              active ? "text-white" : "text-admin-fg-2 hover:bg-admin-raised/80 hover:text-admin-fg",
            )}
          >
            {active ? (
              <motion.span
                layoutId={`admin-filter-pill-${groupId}`}
                transition={ADMIN_SPRING}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-sm bg-admin-selected ring-1 ring-white/[0.06]"
              />
            ) : null}
            <span className="relative z-10">{option.label}</span>
            {option.count !== undefined ? (
              <AdminRollingNumber
                value={option.count}
                className={cn("relative z-10 font-admin-mono text-xs transition-colors", active ? "text-admin-fg-2" : "text-admin-fg-3")}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
