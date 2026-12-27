"use client";

import { useEffect, useRef } from "react";

export function fieldFeedback(id: string, error?: string) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={`${id}-error`} role="alert" className="text-xs leading-5 text-admin-danger">
      {message}
    </p>
  ) : null;
}

export function focusEditorField(id: string) {
  requestAnimationFrame(() => {
    const field = document.getElementById(id);
    if (!field) return;
    if (field.hidden) {
      const toggle = field.closest("[data-markdown-editor]")?.querySelector<HTMLButtonElement>("[data-markdown-toggle]");
      toggle?.click();
      if (toggle) requestAnimationFrame(() => field.focus({ preventScroll: true }));
    }
    field.focus({ preventScroll: true });
    // A long Markdown field can be taller than the available viewport.
    (document.getElementById(`${id}-error`) ?? field).scrollIntoView({ block: "center" });
  });
}

export const saveShortcut = { "aria-keyshortcuts": "Control+S Meta+S", title: "保存 (Ctrl / ⌘ + S)" };

export function useSaveShortcut(save: () => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s"
        || event.shiftKey || event.altKey || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      if (event.repeat || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      save();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [save]);
}

// Double clicks and repeated shortcuts can land before React disables the buttons.
// A late response may update the list, but must never navigate away from a new editor.
export function useSaveRequest() {
  const pending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  return async (request: (isCurrent: () => boolean) => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    const url = window.location.href;
    try {
      await request(() => mounted.current && url === window.location.href);
    } finally {
      pending.current = false;
    }
  };
}
