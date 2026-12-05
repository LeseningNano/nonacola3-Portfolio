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
        className="flex min-h-11 w-full items-center gap-2.5 border border-white/15 bg-[#0a0a0d]/72 px-3.5 text-left text-white backdrop-blur-md transition-colors hover:border-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
        style={{ fontFamily: "var(--font-jetbrains-mono)" }}
      >
        <Image src="/avatar.webp" alt="" width={24} height={24} className="size-6 object-cover" />
        <span className="text-xs tracking-[0.2em]">INFO</span>
        <span className="text-[10px] tracking-wider text-neutral-400">PROFILE · CONTACT</span>
        <Plus
          aria-hidden="true"
          className={`ml-auto size-4 shrink-0 transition-transform duration-[220ms] ease-(--ease-menu) motion-reduce:transition-none ${open ? "rotate-45" : ""}`}
        />
      </button>

      <div
        id="hud-info-panel"
        role="region"
        aria-label="个人信息与联系方式"
        aria-hidden={!open}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-(--ease-menu) motion-reduce:transition-none ${
          open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mb-2 grid gap-3 border border-white/15 bg-[#0a0a0d]/72 p-3.5 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <Image src="/avatar.webp" alt="" width={48} height={48} className="size-12 border border-white/20 object-cover" />
              <div>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-base" style={{ fontFamily: "var(--font-montserrat)" }}>{siteConfig.name}</span>
                  <span className="text-xs text-neutral-400">a.k.a. ナノナ</span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-300">自我迭代中</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-y border-white/15" style={{ fontFamily: "var(--font-jetbrains-mono)" }}>
              <a href={`mailto:${siteConfig.email}`} className="inline-flex min-h-11 min-w-0 items-center truncate text-xs text-neutral-300 hover:text-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none">
                {siteConfig.email}
              </a>
              <button type="button" onClick={copyEmail} className="min-h-11 min-w-[4.5rem] px-1 text-right text-[10px] tracking-wider text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
                <span aria-live="polite">{copyCount ? "COPIED" : "COPY"}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {socialLinks.map(({ name, url }) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="grid min-h-11 place-items-center border border-white/15 px-1 text-center text-[11px] text-neutral-300 transition-colors hover:border-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none">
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
