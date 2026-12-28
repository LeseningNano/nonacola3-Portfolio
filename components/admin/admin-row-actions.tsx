"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { ADMIN_MORPH_TRANSITION } from "@/components/admin/admin-motion";
import { adminIconActionClass } from "@/components/admin/admin-action-styles";
import { cn } from "@/lib/utils";

export function useDeleteConfirmation() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const timer = window.setTimeout(() => setId(null), 5000);
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setId(null);
    };
    window.addEventListener("keydown", close);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", close);
    };
  }, [id]);
  return [id, setId] as const;
}

export function AdminRowActions({
  confirming, disabled, label, onDelete, onCancel, children,
}: {
  confirming: boolean;
  disabled: boolean;
  label: string;
  onDelete: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div className={cn(
      "col-start-3 row-span-2 row-start-1 flex items-center justify-end gap-1 lg:col-auto lg:row-span-1 lg:row-auto",
      confirming && "max-sm:col-span-full max-sm:row-span-1 max-sm:row-start-3 max-sm:pt-1",
    )}>
      <AnimatePresence mode="wait" initial={false}>
        {confirming ? (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="inline-flex items-center gap-2 sm:gap-1"
          >
            <button
              type="button"
              disabled={disabled}
              aria-label={`确认删除 ${label}`}
              onClick={onDelete}
              className="inline-flex h-[var(--ui-touch)] shrink-0 items-center gap-1 rounded-lg bg-admin-danger px-3 admin-compact font-medium whitespace-nowrap text-admin-danger-fg transition-[filter,transform] hover:brightness-110 active:scale-[0.97] disabled:opacity-50 sm:h-[var(--ui-control)] sm:px-2.5"
            >
              <Check aria-hidden="true" className="size-3.5" />
              确认删除
            </button>
            <button type="button" aria-label="取消删除" onClick={onCancel}
              className={cn(adminIconActionClass, "max-sm:size-[var(--ui-touch)]")}>
              <X aria-hidden="true" />
            </button>
          </motion.div>
        ) : (
          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={ADMIN_MORPH_TRANSITION} className="flex items-center gap-0.5">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
