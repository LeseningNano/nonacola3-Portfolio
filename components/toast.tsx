"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "error" | "info" | "success";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  exiting?: boolean;
}
interface Ctx {
  toast: (msg: string, kind?: ToastKind) => void;
  error: (msg: string) => void;
  success: (msg: string) => void;
}

const ToastCtx = createContext<Ctx>({ toast: () => {}, error: () => {}, success: () => {} });

const TOAST_DURATION_MS = 3500;
const TOAST_EXIT_MS = 180;

let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timeouts = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const exitTimeouts = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const remove = useCallback((id: number) => {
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

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, kind, message }]);
    const t = setTimeout(() => remove(id), TOAST_DURATION_MS);
    timeouts.current.set(id, t);
  }, [remove]);

  const error = useCallback((m: string) => toast(m, "error"), [toast]);
  const success = useCallback((m: string) => toast(m, "success"), [toast]);

  useEffect(() => {
    const activeTimeouts = timeouts.current;
    const activeExitTimeouts = exitTimeouts.current;
    return () => {
      activeTimeouts.forEach((t) => clearTimeout(t));
      activeExitTimeouts.forEach((t) => clearTimeout(t));
    };
  }, []);

  return (
    <ToastCtx.Provider value={{ toast, error, success }}>
      {children}
      <div className="fixed top-4 right-4 z-[10001] flex flex-col items-end gap-2 pointer-events-none">
        {toasts.map((t) => {
          const Icon = t.kind === "error" ? AlertCircle : t.kind === "success" ? CheckCircle2 : Info;
          return (
            <div
              key={t.id}
              role={t.kind === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-2xl backdrop-blur-md min-w-[220px] max-w-[400px] ${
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
              <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="关闭通知"
                onClick={() => remove(t.id)}
                className="grid size-6 shrink-0 place-items-center rounded-sm text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X aria-hidden="true" className="size-3.5" />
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
