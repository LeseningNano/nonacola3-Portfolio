"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/lib/config";
import {
  getActiveNavSection,
  getNavbarInnerClass,
  getScrollProgress,
  shouldGateNavbarOnIntro,
  shouldHideNavbar,
  shouldShowScrollProgress,
  type NavSectionId,
} from "@/lib/portfolio-navigation";
import { isAdminPath } from "@/lib/admin-navigation";

const NAV_ITEMS: Array<{ id: NavSectionId; href: string; label: string }> = [
  { id: "works", href: "/works", label: "WORKS" },
  { id: "news", href: "/news", label: "NEWS" },
];

const SCROLL_THRESHOLD = 80;

export function closeMobileMenuOnDesktop(
  matches: boolean,
  actions: {
    clearTimer: () => void;
    cancelFrame: () => void;
    setOpen: (open: false) => void;
    setMounted: (mounted: false) => void;
    unlockScroll: () => void;
  }
) {
  if (!matches) return;
  actions.clearTimer();
  actions.cancelFrame();
  actions.setOpen(false);
  actions.setMounted(false);
  actions.unlockScroll();
}

export function subscribeToDesktopMenuClose(
  mediaQuery: Pick<MediaQueryList, "matches" | "addEventListener" | "removeEventListener">,
  close: () => void
): () => void {
  const handleChange = () => {
    if (mediaQuery.matches) close();
  };
  mediaQuery.addEventListener("change", handleChange);
  handleChange();
  return () => mediaQuery.removeEventListener("change", handleChange);
}

export function remeasureWhenFontsReady(
  fonts: Pick<FontFaceSet, "ready"> | undefined,
  place: () => void
): () => void {
  let cancelled = false;
  if (fonts) {
    void fonts.ready.then(() => {
      if (!cancelled) place();
    });
  }
  return () => {
    cancelled = true;
  };
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRafRef = useRef(0);
  const [hoveredSection, setHoveredSection] = useState<NavSectionId | null>(null);
  const linkRefs = useRef<Partial<Record<NavSectionId, HTMLAnchorElement | null>>>({});
  const underlineRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const activeSection = getActiveNavSection(pathname);
  const showProgress = shouldShowScrollProgress(pathname);
  const underlineTarget = hoveredSection ?? activeSection;

  // 下划线直接写 DOM 样式（不走 state），悬停预览优先于当前路由
  useLayoutEffect(() => {
    function place() {
      const underline = underlineRef.current;
      if (!underline) return;
      const link = underlineTarget ? linkRefs.current[underlineTarget] : null;
      if (!link) {
        underline.style.opacity = "0";
        return;
      }
      underline.style.opacity = "1";
      underline.style.width = `${link.offsetWidth}px`;
      underline.style.transform = `translateX(${link.offsetLeft}px)`;
    }
    place();
    window.addEventListener("resize", place);
    const cancelFontReady = remeasureWhenFontsReady(document.fonts, place);
    return () => {
      window.removeEventListener("resize", place);
      cancelFontReady();
    };
  }, [underlineTarget]);

  // /works 索引页有开场幕布：导航栏等 portfolio-intro-done 再弹出，其他子页直接显示
  const [revealed, setRevealed] = useState(() => !shouldGateNavbarOnIntro(pathname));

  /* eslint-disable react-hooks/set-state-in-effect -- route transitions must synchronously reset the reveal state before paint. */
  useLayoutEffect(() => {
    if (!shouldGateNavbarOnIntro(pathname)) {
      setRevealed(true);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(true);
      return;
    }
    setRevealed(false);
  }, [pathname]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useLayoutEffect(() => {
    function handleIntroDone() {
      setRevealed(true);
    }
    window.addEventListener("portfolio-intro-done", handleIntroDone);
    return () => window.removeEventListener("portfolio-intro-done", handleIntroDone);
  }, []);

  const [noticeOpen, setNoticeOpen] = useState(false);
  useEffect(() => {
    function handleNotice(event: Event) {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      setNoticeOpen(Boolean(detail?.open));
    }
    window.addEventListener("server-notice-open", handleNotice);
    return () => window.removeEventListener("server-notice-open", handleNotice);
  }, []);

  function openMenu() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    cancelAnimationFrame(openRafRef.current);
    setMounted(true);
    openRafRef.current = requestAnimationFrame(() => {
      openRafRef.current = requestAnimationFrame(() => setOpen(true));
    });
  }

  function closeMenu() {
    if (!mounted) return;
    cancelAnimationFrame(openRafRef.current);
    setOpen(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setMounted(false);
      closeTimerRef.current = null;
    }, 320);
  }

  /* eslint-disable react-hooks/set-state-in-effect -- route changes must immediately close the existing public navigation menu. */
  useEffect(() => {
    cancelAnimationFrame(openRafRef.current);
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(false);
    setMounted(false);
  }, [pathname]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    function check() {
      const container = document.getElementById("main-scroll");
      const y = container ? container.scrollTop : window.scrollY;
      const winY = window.scrollY;
      setScrolled(y > SCROLL_THRESHOLD || winY > SCROLL_THRESHOLD);

      const containerScrolls = container !== null && container.scrollHeight > container.clientHeight;
      const scrollTop = containerScrolls ? container.scrollTop : window.scrollY;
      const viewport = containerScrolls ? container.clientHeight : window.innerHeight;
      const scrollHeight = containerScrolls
        ? container.scrollHeight
        : document.documentElement.scrollHeight;

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${getScrollProgress(scrollTop, scrollHeight, viewport)})`;
      }
    }

    document.addEventListener("scroll", check, { capture: true, passive: true });
    const container = document.getElementById("main-scroll");
    if (container) container.addEventListener("scroll", check, { passive: true });
    const t = setTimeout(check, 300);
    check();

    return () => {
      document.removeEventListener("scroll", check, { capture: true });
      if (container) container.removeEventListener("scroll", check);
      clearTimeout(t);
    };
  }, [pathname]);

  useEffect(() => {
    if (mounted) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    return subscribeToDesktopMenuClose(mediaQuery, () => {
      closeMobileMenuOnDesktop(true, {
        clearTimer: () => {
          if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        },
        cancelFrame: () => cancelAnimationFrame(openRafRef.current),
        setOpen,
        setMounted,
        unlockScroll: () => { document.body.style.overflow = ""; },
      });
    });
  }, [mounted]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      cancelAnimationFrame(openRafRef.current);
    };
  }, []);

  if (isAdminPath(pathname) || shouldHideNavbar(pathname)) return null;

  const barVisible = noticeOpen || scrolled || mounted;

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 motion-reduce:transition-none ${
        revealed ? "" : "-translate-y-full invisible"
      }`}
      style={{ transitionTimingFunction: "var(--ease-menu)" }}
    >
      {showProgress && (
        <div
          ref={progressRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px origin-left bg-white"
          style={{ transform: "scaleX(0)" }}
        />
      )}
      <div
        className={`transition-colors duration-300 ${
          noticeOpen
            ? "bg-black border-b border-white/5"
            : barVisible
              ? "bg-black/80 backdrop-blur-md border-b border-white/5"
              : ""
        }`}
      >
        <div className={getNavbarInnerClass(barVisible)} style={{ transitionTimingFunction: "var(--ease-menu)" }}>
          <Link href="/" className="font-normal text-base md:text-lg" style={{ fontFamily: "var(--font-bitcount)" }}>
            {siteConfig.name}
          </Link>

          <div
            className="relative hidden items-center gap-10 md:flex"
            onMouseLeave={() => setHoveredSection(null)}
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.id}
                ref={(el) => {
                  linkRefs.current[item.id] = el;
                }}
                href={item.href}
                onMouseEnter={() => setHoveredSection(item.id)}
                onFocus={() => setHoveredSection(item.id)}
                onBlur={() => setHoveredSection(null)}
                aria-current={activeSection === item.id ? "page" : undefined}
                className={`py-2 text-[13px] tracking-[0.2em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  activeSection === item.id ? "text-white" : "text-neutral-300 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <span
              ref={underlineRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-px bg-white opacity-0 transition-[transform,width,opacity] duration-[400ms] motion-reduce:transition-none"
              style={{ transitionTimingFunction: "var(--ease-menu)" }}
            />
          </div>

          <button
            aria-label="菜单"
            className="-mr-3 p-3 text-neutral-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white md:hidden"
            onClick={() => (open ? closeMenu() : openMenu())}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* 移动端：全屏覆盖菜单 */}
      {mounted && (
        <div
          className={`md:hidden fixed inset-0 top-16 z-30 bg-[#0a0a0a]/95 backdrop-blur-sm flex flex-col transition-transform duration-300 ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ transitionTimingFunction: "var(--ease-menu)" }}
        >
          <div className="flex-1 flex flex-col items-start justify-center px-[var(--ui-page-gutter)] gap-1">
            {NAV_ITEMS.map((item, i) => (
              <Link
                key={item.id}
                href={item.href}
                onClick={closeMenu}
                aria-current={activeSection === item.id ? "page" : undefined}
                className={`text-3xl py-2 transition-colors animate-fade-in opacity-0 ${
                  activeSection === item.id ? "text-white" : "text-neutral-300 hover:text-white"
                }`}
                style={{
                  fontFamily: "var(--font-bitcount)",
                  animationDelay: `${i * 60}ms`,
                }}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
