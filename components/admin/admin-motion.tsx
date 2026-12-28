"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Check, Copy, Loader2, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Snappy, interruptible spring for indicators, toggles, and micro-morphs. */
export const ADMIN_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 38,
  mass: 0.72,
};

/** Fluid FLIP spring for same-view list/grid reordering. */
export const ADMIN_SPRING_LAYOUT = {
  type: "spring" as const,
  stiffness: 440,
  damping: 36,
  mass: 0.8,
};

/** Fast, crisp transition for inline text/status/badge/filter swaps. */
export const ADMIN_MORPH_TRANSITION = {
  duration: 0.12,
  ease: [0.22, 1, 0.36, 1] as const,
};

/** Smooth entrance transition for admin page & section changes. */
export const ADMIN_PAGE_TRANSITION = {
  duration: 0.2,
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
    <span className={cn("inline-flex overflow-hidden align-baseline tabular-nums", className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={value}
          initial={{ y: 5, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -5, opacity: 0 }}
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
    <div
      ref={containerRef}
      className={cn("inline-flex shrink-0 items-center gap-1", className)}
    >
      <AnimatePresence mode="wait" initial={false}>
        {confirming && !pending ? (
          <motion.div
            key="confirm"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={ADMIN_MORPH_TRANSITION}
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
              className="inline-flex h-[var(--ui-control)] max-sm:h-[var(--ui-touch)] items-center gap-1 rounded-lg bg-admin-danger px-2 admin-compact font-medium text-admin-danger-fg shadow-sm transition-[filter,transform] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-danger disabled:pointer-events-none disabled:opacity-50"
            >
              <Check aria-hidden="true" className="size-3.5" />
              {confirmLabel}
            </button>
            <button
              type="button"
              aria-label="取消删除"
              title="取消"
              onClick={() => setConfirming(false)}
              className="grid size-[var(--ui-control)] max-sm:size-[var(--ui-touch)] place-items-center rounded-lg text-admin-fg-3 transition-[background-color,color,transform] hover:bg-admin-selected hover:text-admin-fg active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="idle"
            type="button"
            disabled={isLocked}
            title={title}
            aria-label={ariaLabel}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={ADMIN_MORPH_TRANSITION}
            onClick={() => setConfirming(true)}
            className={cn(
              "inline-flex h-[var(--ui-control)] max-sm:h-[var(--ui-touch)] items-center gap-1.5 rounded-lg px-2 admin-compact font-medium text-admin-danger transition-[background-color,color,transform] hover:bg-admin-danger/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-danger disabled:pointer-events-none disabled:opacity-50",
              compact && "w-[var(--ui-control)] justify-center px-0 max-sm:w-[var(--ui-touch)] [&_svg]:size-4",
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
    </div>
  );
}

/**
 * Tactile copy button with inline Check/Copy morph (inspired by @dev_ya reel).
 */
export function AdminCopyButton({
  value,
  ariaLabel = "复制链接",
  className,
}: {
  value: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in insecure context
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? "已复制" : ariaLabel}
      title={copied ? "已复制" : ariaLabel}
      className={cn(
        "inline-flex h-[var(--ui-control)] max-sm:h-[var(--ui-touch)] items-center gap-1 rounded-lg px-2 admin-compact transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent",
        copied
          ? "bg-admin-success/15 text-admin-success-text"
          : "text-admin-fg-3 hover:bg-admin-raised hover:text-admin-fg",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="copied"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="inline-flex items-center gap-1"
          >
            <Check aria-hidden="true" className="size-3.5" />
            <span>已复制</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.88 }}
            transition={ADMIN_MORPH_TRANSITION}
            className="inline-flex items-center gap-1"
          >
            <Copy aria-hidden="true" className="size-3.5" />
            <span>复制</span>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
