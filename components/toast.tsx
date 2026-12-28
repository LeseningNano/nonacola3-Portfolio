"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "error" | "info" | "success";
type ToastId = number | string;
interface Toast {
  id: ToastId;
  kind: ToastKind;
  message: string;
  exiting?: boolean;
}
interface Ctx {
  toast: (msg: string, kind?: ToastKind, operation?: string) => void;
  error: (msg: string, operation?: string) => void;
  success: (msg: string, operation?: string) => void;
  dismiss: (operation: string) => void;
}

const ToastCtx = createContext<Ctx>({ toast: () => {}, error: () => {}, success: () => {}, dismiss: () => {} });

const TOAST_DURATION_MS = 3500;
const TOAST_EXIT_MS = 180;

let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timeouts = useRef<Map<ToastId, ReturnType<typeof setTimeout>>>(new Map());
  const exitTimeouts = useRef<Map<ToastId, ReturnType<typeof setTimeout>>>(new Map());

  const remove = useCallback((id: ToastId) => {
    const t = timeouts.current.get(id);
    if (t) {
      clearTimeout(t);
      timeouts.current.delete(id);
    }
    if (exitTimeouts.current.has(id)) return;

    setToasts((prev) => prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)));
    const exitTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      exitTimeouts.current.delete(id);
    }, TOAST_EXIT_MS);
    exitTimeouts.current.set(id, exitTimer);
  }, []);

  const toast = useCallback((message: string, kind: ToastKind = "info", operation?: string) => {
    // Retrying the same operation replaces its last result, even mid-dismissal.
    const id = operation ? "operation:" + operation : nextId++;
    clearTimeout(timeouts.current.get(id));
    clearTimeout(exitTimeouts.current.get(id));
    exitTimeouts.current.delete(id);
    setToasts((prev) => [...prev.filter((item) => item.id !== id), { id, kind, message }]);
    const t = setTimeout(() => remove(id), TOAST_DURATION_MS);
    timeouts.current.set(id, t);
  }, [remove]);

  const value = useMemo<Ctx>(() => ({
    toast,
    error: (message, operation) => toast(message, "error", operation),
    success: (message, operation) => toast(message, "success", operation),
    dismiss: (operation) => {
      const id = "operation:" + operation;
      if (timeouts.current.has(id)) remove(id);
    },
  }), [toast, remove]);

  useEffect(() => {
    const activeTimeouts = timeouts.current;
    const activeExitTimeouts = exitTimeouts.current;
    return () => {
      activeTimeouts.forEach((t) => clearTimeout(t));
      activeExitTimeouts.forEach((t) => clearTimeout(t));
    };
  }, []);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div data-toast-region className="fixed top-4 right-4 z-[10001] flex flex-col items-end gap-2 pointer-events-none">
        {toasts.map((t) => {
          const Icon = t.kind === "error" ? AlertCircle : t.kind === "success" ? CheckCircle2 : Info;
          return (
            <div
              key={t.id}
              role={t.kind === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex items-center gap-3 rounded-[var(--ui-panel-radius)] border py-2 pr-2 pl-4 text-sm shadow-2xl backdrop-blur-md min-w-[220px] max-w-[400px] ${
                t.exiting ? "animate-toast-out" : "animate-toast-in"
              } ${
                t.kind === "error"
                  ? "border-red-500/35 bg-[#1c1012]/92 text-red-100"
                  : t.kind === "success"
                    ? "border-emerald-500/25 bg-[#141716]/92 text-neutral-100"
                    : "border-white/12 bg-[#16161a]/92 text-neutral-100"
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`size-4 shrink-0 ${
                  t.kind === "error"
                    ? "text-red-400"
                    : t.kind === "success"
                      ? "text-emerald-400"
                      : "text-neutral-400"
                }`}
              />
              <span className="min-w-0 flex-1 leading-snug wrap-anywhere">{t.message}</span>
              <button
                type="button"
                aria-label="关闭通知"
                onClick={() => remove(t.id)}
                className="grid size-8 shrink-0 place-items-center rounded-lg max-sm:size-[var(--ui-touch)] focus-visible:outline-2 focus-visible:outline-white text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
