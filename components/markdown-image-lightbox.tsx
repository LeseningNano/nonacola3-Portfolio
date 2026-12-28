"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const LIGHTBOX_CLOSE_MS = 220;

export function getLightboxAnimationClasses(closing: boolean) {
  return {
    backdrop: closing ? "animate-lightbox-backdrop-out" : "animate-lightbox-backdrop",
    content: closing ? "animate-lightbox-zoom-out" : "animate-lightbox-zoom",
  };
}

export function MarkdownImageLightbox({ src, alt, title, width, height }: {
  src: string;
  alt: string;
  title?: string;
  width?: string | number;
  height?: string | number;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caption = title ?? alt;

  const openLightbox = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setClosing(false);
    setOpen(true);
  }, []);

  const closeLightbox = useCallback(() => {
    if (!open || closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpen(false);
      setClosing(false);
      return;
    }
    setClosing(true);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);
      setClosing(false);
    }, LIGHTBOX_CLOSE_MS);
  }, [open, closing]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const trigger = triggerRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);

  const anim = getLightboxAnimationClasses(closing);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`放大图片${alt ? `：${alt}` : ""}`}
        className="cursor-zoom-in focus-visible:outline-2 focus-visible:outline-white"
        onClick={openLightbox}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} title={title} width={width} height={height} loading="lazy" decoding="async" className="block max-h-[80vh] w-auto max-w-full object-contain" />
      </button>
      {open && createPortal(
        <dialog
          ref={dialogRef}
          data-modal=""
          onCancel={(event) => {
            event.preventDefault();
            closeLightbox();
          }}
          aria-label={caption || "图片预览"}
          className={`fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-black/92 px-4 pt-[calc(4.25rem+env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm open:flex backdrop:bg-transparent motion-reduce:animate-none ${anim.backdrop}`}
          onClick={(event) => { if (event.target === event.currentTarget) closeLightbox(); }}
        >
          <button
            type="button"
            aria-label="关闭图片预览"
            onClick={closeLightbox}
            className={`absolute top-[calc(1rem+env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10 flex size-11 items-center justify-center text-white transition-[color,opacity] duration-200 hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-white ${closing ? "opacity-0" : "opacity-100"}`}
          >
            <X aria-hidden="true" className="size-6" />
          </button>
          <div className={`flex max-h-full min-w-0 max-w-[min(100%,92vw)] origin-center flex-col items-center gap-3 motion-reduce:animate-none ${anim.content}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="min-h-0 max-h-[90dvh] max-w-full object-contain" />
            {caption && <p className="max-h-[25dvh] max-w-full shrink-0 overflow-y-auto overscroll-contain text-center text-sm wrap-anywhere text-neutral-300">{caption}</p>}
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
}
