"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { siteConfig, socialLinks } from "@/lib/config";

export function HudInfoDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [copyCount, setCopyCount] = useState(0);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!open || !drawer) return;
    // 展开时保持关闭入口可见。布局稳定后不干预用户滚动。
    const observer = new ResizeObserver(() => {
      triggerRef.current?.scrollIntoView({ behavior: "instant", block: "nearest", inline: "nearest" });
    });
    observer.observe(drawer);
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    let startedOutside = false;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      onOpenChange(false);
      triggerRef.current?.focus();
    }

    function handlePointerDown(event: PointerEvent) {
      startedOutside = event.target instanceof Node && !drawerRef.current?.contains(event.target);
    }

    function handleDocumentClick(event: MouseEvent) {
      if (startedOutside && event.target instanceof Node && !drawerRef.current?.contains(event.target)) {
        onOpenChange(false);
      }
      startedOutside = false;
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("click", handleDocumentClick);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!copyCount) return;
    const timeout = setTimeout(() => setCopyCount(0), 2000);
    return () => clearTimeout(timeout);
  }, [copyCount]);

  async function copyEmail() {
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(siteConfig.email);
    } catch {
      return;
    }
    setCopyCount((count) => count + 1);
  }

  return (
    <div ref={drawerRef} className="relative flex flex-col-reverse">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls="hud-info-panel"
        onClick={() => onOpenChange(!open)}
        className="hud-panel flex min-h-11 w-full scroll-mb-[calc(env(safe-area-inset-bottom)+1.5rem)] items-center md:scroll-mb-0 gap-2.5 text-left text-white transition-colors hover:border-white/70 active:border-white/70 active:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 md:focus-visible:-outline-offset-2 focus-visible:outline-white motion-reduce:transition-none 2xl:min-h-[52px] 2xl:gap-3 min-[2000px]:min-h-14"
        style={{ fontFamily: "var(--font-jetbrains-mono)" }}
      >
        <Image src="/avatar.webp" alt="" width={28} height={28} className="size-6 object-cover 2xl:size-7" />
        <span className="text-xs tracking-[0.2em] 2xl:text-[13px] min-[2000px]:text-sm">INFO</span>
        <span className="text-[10px] tracking-wider text-neutral-400 2xl:text-[11px] min-[2000px]:text-xs">PROFILE · CONTACT</span>
        <Plus
          aria-hidden="true"
          className={`ml-auto size-4 shrink-0 transition-transform duration-[220ms] ease-(--ease-menu) motion-reduce:transition-none 2xl:size-5 ${open ? "rotate-45" : ""}`}
        />
      </button>

      <div
        id="hud-info-panel"
        role="region"
        aria-label="个人信息与联系方式"
        aria-hidden={!open}
        inert={!open}
        className={`grid select-text transition-[grid-template-rows,opacity] duration-[220ms] ease-(--ease-menu) motion-reduce:transition-none ${
          open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="hud-panel hud-panel-body mb-2 grid gap-2.5 md:gap-3 2xl:mb-3 2xl:gap-3.5 min-[2000px]:gap-4">
            <div className="flex items-center gap-3 2xl:gap-3.5">
              <Image src="/avatar.webp" alt="" width={56} height={56} className="size-12 border border-white/20 object-cover 2xl:size-14" />
              <div>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-base 2xl:text-lg min-[2000px]:text-xl" style={{ fontFamily: "var(--font-montserrat)" }}>{siteConfig.name}</span>
                  <span className="text-xs text-neutral-400 2xl:text-[13px]">a.k.a. ナノナ</span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-300 2xl:text-sm">自我迭代中</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-y border-white/15" style={{ fontFamily: "var(--font-jetbrains-mono)" }}>
              <a href={`mailto:${siteConfig.email}`} className="inline-flex min-h-11 min-w-0 items-center truncate text-xs text-neutral-300 hover:text-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none 2xl:text-[13px] min-[2000px]:text-sm">
                {siteConfig.email}
              </a>
              <button type="button" onClick={copyEmail} className="min-h-11 min-w-[4.5rem] px-1 text-right text-[10px] tracking-wider text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-white 2xl:text-xs">
                <span aria-live="polite">{copyCount ? "COPIED" : "COPY"}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 2xl:gap-2">
              {socialLinks.map(({ name, url }) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="grid min-h-11 place-items-center whitespace-nowrap border border-white/15 px-1 text-center text-[11px] text-neutral-300 transition-colors hover:border-white/70 hover:text-white active:border-white/70 active:text-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none 2xl:text-xs min-[2000px]:min-h-12 min-[2000px]:text-[13px]">
                  {name}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
