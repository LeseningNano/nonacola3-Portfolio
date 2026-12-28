// /works 索引页有开场幕布：导航栏在动画结束（portfolio-intro-done）前隐藏。
// 其他子页没有开场动画，导航栏保持常驻。
export function shouldGateNavbarOnIntro(pathname: string): boolean {
  return pathname === "/works";
}

// 首页为锁定单屏游戏 HUD，不显示顶部导航栏。
export function shouldHideNavbar(pathname: string): boolean {
  return pathname === "/";
}

// 访问提示横幅只在首页出现，切换页面即关闭。
export function shouldShowServerNotice(pathname: string): boolean {
  return pathname === "/";
}

function isAdminPath(href: string): boolean {
  const pathname = href.split(/[?#]/, 1)[0];
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/") || pathname === "/login";
}

export function shouldUseBlackTransition(from: string, to: string): boolean {
  return !isAdminPath(from) && !isAdminPath(to);
}

export type NavSectionId = "works" | "news";

export const NAV_SECTION_IDS: NavSectionId[] = ["works", "news"];

// 桌面导航下划线的目标：按当前所在子页路由树高亮对应页面入口。
export function getActiveNavSection(pathname: string): NavSectionId | null {
  if (pathname === "/works" || pathname.startsWith("/works/")) return "works";
  if (pathname === "/news" || pathname.startsWith("/news/")) return "news";
  return null;
}

export function getScrollProgress(scrollTop: number, scrollHeight: number, clientHeight: number): number {
  const max = scrollHeight - clientHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, scrollTop / max));
}

// 顶部 1px 滚动进度线只在 /works 索引页显示
export function shouldShowScrollProgress(pathname: string): boolean {
  return pathname === "/works";
}

// 导航栏内容宽度：背景出现前铺满窗口（两侧 24px）；背景淡入时 logo 与链接
// 平滑收进与正文相同的 1920 上限和左右边距（.page-cap + 区块 lg 64px）。
export function getNavbarInnerClass(barVisible: boolean): string {
  const base =
    "mx-auto flex h-16 w-full items-center justify-between px-[var(--ui-page-gutter)] transition-[max-width,padding] duration-500 motion-reduce:transition-none";
  return barVisible ? `${base} max-w-[1920px] md:px-12 lg:px-16` : `${base} max-w-full md:px-6`;
}
