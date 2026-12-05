"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { getEmbedUrl } from "@/lib/utils";

interface ShowreelModalProps {
  onClose: () => void;
  initialShowreel?: { showreelUrl: string; videoType: "url" | "upload" } | null;
}

export function ShowreelModal({ onClose, initialShowreel }: ShowreelModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [showreelUrl, setShowreelUrl] = useState(initialShowreel?.showreelUrl ?? "");
  const [videoType, setVideoType] = useState<"url" | "upload">(initialShowreel?.videoType ?? "url");
  const [loading, setLoading] = useState(initialShowreel === undefined);

  useEffect(() => {
    if (initialShowreel !== undefined) return;
    fetch("/api/showreel")
      .then((res) => res.json())
      .then((data) => {
        if (data?.showreelUrl) setShowreelUrl(data.showreelUrl);
        if (data?.videoType) setVideoType(data.videoType);
      })
      .finally(() => setLoading(false));
  }, [initialShowreel]);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => onClose(), 250);
  }, [isClosing, onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
      }
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleClose();
        return;
      }

      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) {
        e.preventDefault();
        closeButtonRef.current?.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Showreel"
      data-modal
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 ${
        isClosing ? "animate-modal-backdrop-out" : "animate-modal-backdrop"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        className={`relative w-[95vw] md:w-[90vw] 2xl:w-[85vw] max-w-[1600px] border border-neutral-700 ${
          isClosing ? "animate-modal-content-out" : "animate-modal-content"
        }`}
      >
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Close showreel"
          onClick={handleClose}
          className="absolute -top-11 right-0 flex size-11 items-center justify-end text-neutral-400 hover:text-white active:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X aria-hidden="true" className="w-7 h-7 md:w-8 md:h-8" />
        </button>

        {/* Video */}
        <div className="aspect-video max-h-[calc(100dvh-6rem)] w-full overflow-hidden bg-black">
          {loading ? (
            <div className="w-full h-full flex items-center justify-center bg-neutral-900">
              <div className="w-8 h-8 border-2 border-neutral-600 border-t-white rounded-full animate-spin" />
            </div>
          ) : videoType === "upload" ? (
            <video
              src={showreelUrl}
              controls
              autoPlay
              muted
              className="w-full h-full object-contain"
            />
          ) : (
            <iframe
              src={`${getEmbedUrl(showreelUrl)}${getEmbedUrl(showreelUrl).includes("?") ? "&" : "?"}mute=1&muted=1`}
              title="Showreel"
              className="w-full h-full"
              allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />
          )}
        </div>
      </div>
    </div>
  );
}
