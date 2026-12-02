"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function MarkdownImageLightbox({ src, alt, title, width, height }: {
  src: string;
  alt: string;
  title?: string;
  width?: string | number;
  height?: string | number;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const caption = title ?? alt;

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`放大图片${alt ? `：${alt}` : ""}`}
        className="cursor-zoom-in focus-visible:outline-2 focus-visible:outline-white"
        onClick={() => setOpen(true)}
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
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
          onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <button
            ref={closeRef}
            type="button"
            aria-label="关闭图片预览"
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 z-10 flex size-11 items-center justify-center text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <X aria-hidden="true" className="size-6" />
          </button>
          <div className="flex max-h-full flex-col items-center gap-3">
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
