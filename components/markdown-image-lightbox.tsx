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
  const closeRef = useRef<HTMLButtonElement>(null);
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
    if (!open) return;
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    return () => {
      trigger?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeLightbox();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeLightbox]);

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
        <div
          data-modal=""
          role="dialog"
          aria-modal="true"
          aria-label={caption || "图片预览"}
          className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/92 backdrop-blur-sm p-4 motion-reduce:animate-none ${anim.backdrop}`}
          onClick={(event) => { if (event.target === event.currentTarget) closeLightbox(); }}
        >
          <button
            ref={closeRef}
            type="button"
            aria-label="关闭图片预览"
            onClick={closeLightbox}
            className={`absolute right-4 top-4 z-10 flex size-11 items-center justify-center text-white transition-[color,opacity] duration-200 hover:text-neutral-300 focus-visible:outline-2 focus-visible:outline-white ${closing ? "opacity-0" : "opacity-100"}`}
          >
            <X aria-hidden="true" className="size-6" />
          </button>
          <div className={`flex max-h-full origin-center flex-col items-center gap-3 motion-reduce:animate-none ${anim.content}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className="max-h-[90vh] max-w-[92vw] object-contain" />
            {caption && <p className="max-w-[92vw] text-center text-sm text-neutral-300">{caption}</p>}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
