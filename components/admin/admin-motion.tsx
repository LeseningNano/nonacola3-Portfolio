"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Snappy, interruptible spring for indicators, toggles, and micro-morphs. */
export const ADMIN_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 36,
  mass: 0.75,
};

/** Fluid FLIP spring for list/grid reordering, card exit, and floating bars. */
export const ADMIN_SPRING_LAYOUT = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.85,
};

/** Crisp micro-blur transition for inline text/status/badge swaps. */
export const ADMIN_MORPH_TRANSITION = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function AdminMotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={ADMIN_SPRING}>
      {children}
    </MotionConfig>
  );
}

/**
 * Vertically rolls numeric counts when values change while keeping SSR output
 * identical and tabular-aligned.
 */
export function AdminRollingNumber({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex overflow-hidden align-baseline tabular-nums", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 7, opacity: 0, filter: "blur(2px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: -7, opacity: 0, filter: "blur(2px)" }}
          transition={ADMIN_MORPH_TRANSITION}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Inline two-step destructive confirmation that morphs in place instead of
 * interrupting focus with a blocking browser confirm() dialog.
 */
export function AdminConfirmDeleteButton({
  onConfirm,
  disabled = false,
  pending = false,
  ariaLabel,
  confirmAriaLabel,
  idleLabel = "删除",
  confirmLabel = "确认删除",
  pendingLabel = "删除中",
  title,
  compact = false,
  className,
}: {
  onConfirm: () => void;
  disabled?: boolean;
  pending?: boolean;
  ariaLabel: string;
  confirmAriaLabel?: string;
  idleLabel?: string;
  confirmLabel?: string;
  pendingLabel?: string;
  title?: string;
  compact?: boolean;
  className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!confirming) return;

    const timer = window.setTimeout(() => setConfirming(false), 4500);
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setConfirming(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setConfirming(false);
      }
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirming]);

  const isLocked = disabled || pending;

  return (
    <motion.div
      ref={containerRef}
      layout
      transition={ADMIN_SPRING}
      className={cn("inline-flex shrink-0 items-center gap-1", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {confirming && !pending ? (
          <motion.div
            key="confirm"
            layout
            initial={{ opacity: 0, scale: 0.92, filter: "blur(3px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.92, filter: "blur(3px)" }}
            transition={ADMIN_SPRING}
            className="inline-flex items-center gap-1"
          >
            <button
              type="button"
              disabled={isLocked}
              title={title}
              aria-label={confirmAriaLabel ?? `确认${ariaLabel}`}
              onClick={() => {
                setConfirming(false);
                onConfirm();
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-sm bg-admin-danger px-2 text-xs font-medium text-white shadow-sm transition-[filter,transform] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-danger disabled:pointer-events-none disabled:opacity-50",
                compact ? "h-7" : "h-7",
              )}
            >
              <Check aria-hidden="true" className="size-3" />
              {confirmLabel}
            </button>
            <button
              type="button"
              aria-label="取消删除"
              title="取消"
              onClick={() => setConfirming(false)}
              className="grid size-7 place-items-center rounded-sm text-admin-fg-3 transition-[background-color,color,transform] hover:bg-admin-selected hover:text-admin-fg active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="idle"
            layout
            type="button"
            disabled={isLocked}
            title={title}
            aria-label={ariaLabel}
            initial={{ opacity: 0, scale: 0.94, filter: "blur(2px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.94, filter: "blur(2px)" }}
            transition={ADMIN_MORPH_TRANSITION}
            onClick={() => setConfirming(true)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-xs font-medium text-admin-danger transition-[background-color,color,transform] hover:bg-admin-danger/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-danger disabled:pointer-events-none disabled:opacity-50",
              compact && "size-8 justify-center px-0",
            )}
          >
            {pending ? (
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Trash2 aria-hidden="true" className="size-3.5" />
            )}
            {compact ? null : <span>{pending ? pendingLabel : idleLabel}</span>}
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
