"use client";

import { useEffect, useState } from "react";
import { useWorksLanguage } from "./works-language-provider";
import type { WorksLocale } from "@/lib/works-copy";

// 紧凑的 EN / 中文 切换器：沿用现有黑白与中性灰视觉语言，
// 两个原生 button，aria-pressed 表明当前语言，键盘原生可操作。
// 页面加载时隐藏，等 works 开场动画结束（portfolio-intro-done）后淡入。
export function WorksLanguageToggle() {
  const { locale, copy, setLocale } = useWorksLanguage();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    function handleIntroDone() {
      setShown(true);
    }
    window.addEventListener("portfolio-intro-done", handleIntroDone, { once: true });
    return () =>
      window.removeEventListener("portfolio-intro-done", handleIntroDone);
  }, []);

  const options: Array<{ value: WorksLocale; label: string }> = [
    { value: "en", label: copy.language.english },
    { value: "zh-CN", label: copy.language.chinese },
  ];

  return (
    <div
      role="group"
      aria-label={copy.language.label}
      inert={!shown}
      className={`flex items-center transition-opacity duration-700 motion-reduce:transition-none ${
        shown ? "opacity-100" : "opacity-0"
      }`}
    >
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={locale === option.value}
          onClick={() => setLocale(option.value)}
          className={`relative flex min-h-11 min-w-11 items-center justify-center px-3 text-xs tracking-widest transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-reduce:transition-none ${
            index > 0 ? "before:absolute before:left-0 before:h-4 before:border-l before:border-neutral-700" : ""
          } ${
            locale === option.value
              ? "text-white underline underline-offset-4"
              : "text-portfolio-muted hover:text-neutral-300"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
