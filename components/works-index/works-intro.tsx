"use client";

import { useEffect, type ReactNode } from "react";
import { SectionHeading } from "@/components/section-heading";

// 与 globals.css 的 Showreel 黑幕节奏同步：570ms 延迟 + 700ms 动画。
const INTRO_TOTAL_MS = 1270;

export function WorksIntro({
  headerAction,
  children,
}: {
  headerAction?: ReactNode;
  children?: ReactNode;
}) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
      return;
    }
    const timer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent("portfolio-intro-done"));
    }, INTRO_TOTAL_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <header className="flex items-end justify-between gap-4">
        <SectionHeading as="h1" title="works." />
        {headerAction}
      </header>
      {children}
    </>
  );
}
