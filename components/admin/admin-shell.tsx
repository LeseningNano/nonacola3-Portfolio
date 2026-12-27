"use client";

import Link from "next/link";
import type { FormEvent, MouseEvent, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Clapperboard,
  ExternalLink,
  Home,
  Images,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Sun,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { logoutAdmin } from "@/app/(admin)/dashboard/actions";
import { storeWorkDraft } from "@/lib/work-draft";
import {
  ADMIN_MORPH_TRANSITION,
  ADMIN_PAGE_TRANSITION,
  ADMIN_SPRING,
  AdminMotionProvider,
  AdminRollingNumber,
} from "@/components/admin/admin-motion";
import {
  AdminWorkbenchProvider,
  useAdminWorkbench,
  type AdminWorkbenchInitialData,
} from "@/components/admin/admin-workbench-context";
import { ArticleEditor } from "@/components/admin/article-editor";
import { HomeWorkspace } from "@/components/admin/home-workspace";
import { MediaLibrary } from "@/components/admin/media-library";
import { NewsWorkspace } from "@/components/admin/news-workspace";
import { ShortPostEditor } from "@/components/admin/short-post-editor";
import { WorkEditor } from "@/components/admin/work-editor";
import { WorksWorkspace } from "@/components/admin/works-workspace";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { installUnsavedAdminHistoryGuard, type UnsavedAdminHistoryGuard } from "@/lib/admin-history-guard";
import {
  ADMIN_NAV_GROUPS,
  guardAdminAction,
  type AdminNavItemId,
} from "@/lib/admin-navigation";
import { getPostKind } from "@/lib/admin-news";
import { cn } from "@/lib/utils";

type NavigationGuard = () => boolean;

const adminNavigationIcons: Record<AdminNavItemId, typeof Clapperboard> = {
  works: Clapperboard,
  news: Newspaper,
  home: Home,
  media: Images,
};

const AdminNavigationGuardContext = createContext<{
  registerNavigationGuard: (guard: NavigationGuard) => () => void;
  confirmNavigation: () => boolean;
} | null>(null);

function AdminNavigationGuardProvider({ children }: { children: ReactNode }) {
  const guardRef = useRef<NavigationGuard | null>(null);
  const registerNavigationGuard = useCallback((guard: NavigationGuard) => {
    guardRef.current = guard;
    return () => {
      if (guardRef.current === guard) guardRef.current = null;
    };
  }, []);
  const confirmNavigation = useCallback(() => guardRef.current?.() ?? true, []);
  const value = useMemo(
    () => ({ registerNavigationGuard, confirmNavigation }),
    [confirmNavigation, registerNavigationGuard],
  );

  return <AdminNavigationGuardContext.Provider value={value}>{children}</AdminNavigationGuardContext.Provider>;
}

/**
 * Legacy compatibility hook retained for standalone editor rendering & tests.
 * Inside AdminWorkbenchProvider, navigation guards are handled centrally via in-app Dialog.
 */
export function useAdminNavigationGuard(guard: NavigationGuard, isDirty = false) {
  const context = useContext(AdminNavigationGuardContext);
  const historyGuardRef = useRef<UnsavedAdminHistoryGuard | null>(null);
  const allowNextHistoryPop = useCallback(() => historyGuardRef.current?.allowNextPop(), []);
  const navigateAfterRelease = useCallback((navigate: () => void) => {
    const historyGuard = historyGuardRef.current;
    if (historyGuard) historyGuard.navigateAfterRelease(navigate);
    else navigate();
  }, []);

  useEffect(() => context?.registerNavigationGuard(guard), [context, guard]);

  useEffect(() => {
    if (!isDirty || !context) return;

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const historyGuard = installUnsavedAdminHistoryGuard({
      history: window.history,
      target: window,
      href: window.location.href,
      currentHref: () => window.location.href,
      confirmLeave: guard,
    });
    historyGuardRef.current = historyGuard;
    window.addEventListener("beforeunload", warnBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      historyGuard.remove();
      if (historyGuardRef.current === historyGuard) historyGuardRef.current = null;
    };
  }, [context, guard, isDirty]);

  return { allowNextHistoryPop, navigateAfterRelease };
}

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-accent";
const iconButtonClass = `grid size-8 shrink-0 place-items-center max-md:size-[var(--ui-touch)] rounded-md text-admin-fg-3 transition-[background-color,color,transform] duration-150 hover:bg-admin-raised hover:text-admin-fg active:scale-[0.95] ${focusRing}`;

function WorkbenchNavigation({
  onNavigate,
  scope,
}: {
  onNavigate?: () => void;
  scope: "desktop" | "mobile";
}) {
  const { route, navigate, works, posts, mediaInventory } = useAdminWorkbench();
  const activeItem = route.section;

  const counts: Record<AdminNavItemId, number | undefined> = {
    works: works.length,
    news: posts.length,
    home: undefined,
    media: mediaInventory?.count,
  };

  return (
    <nav aria-label="管理员导航" className="flex flex-col gap-5">
      {ADMIN_NAV_GROUPS.map((group) => (
        <section key={group.label} aria-label={group.label} className="flex flex-col gap-1">
          <h2 className="mb-1 px-2.5 font-admin-mono text-[11px] tracking-wider text-admin-fg-3">
            {group.label}
          </h2>
          {group.items.map((item) => {
            const Icon = adminNavigationIcons[item.id];
            const isActive = activeItem === item.id;
            const count = counts[item.id];

            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                  if (
                    event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.altKey ||
                    event.ctrlKey ||
                    event.shiftKey
                  ) {
                    return;
                  }
                  event.preventDefault();
                  if (!(isActive && route.section === "works" && route.view === "list")) {
                    navigate(item.href);
                  }
                  onNavigate?.();
                }}
                className={cn(
                  "relative flex h-9 items-center justify-between gap-2.5 max-md:h-[var(--ui-touch)] rounded-lg px-2.5 text-[13px] font-medium transition-[color,transform] duration-150 active:scale-[0.985]",
                  focusRing,
                  isActive
                    ? "text-admin-selected-fg"
                    : "text-admin-fg-2 hover:bg-admin-raised hover:text-admin-fg",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId={`admin-nav-active-${scope}`}
                    transition={ADMIN_SPRING}
                    aria-hidden="true"
                    className="admin-pill-active pointer-events-none absolute inset-0 rounded-lg shadow-[inset_2.5px_0_0_var(--admin-accent)]"
                  />
                ) : null}
                <span className="relative z-10 flex items-center gap-2.5">
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-colors duration-150",
                      isActive ? "text-admin-accent" : "text-admin-fg-3",
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {count !== undefined ? (
                  <AdminRollingNumber
                    value={count}
                    className={cn(
                      "relative z-10 font-admin-mono text-[11px]",
                      isActive ? "text-admin-fg-2" : "text-admin-fg-3",
                    )}
                  />
                ) : null}
              </a>
            );
          })}
        </section>
      ))}
    </nav>
  );
}

function WorkbenchAccountFooter({ userName }: { userName?: string | null }) {
  const { theme, toggleTheme, confirmLeaveIfDirty, isDirty } = useAdminWorkbench();
  const name = userName?.trim() || "Admin";
  const formRef = useRef<HTMLFormElement>(null);

  const confirmedLogout = useRef(false);
  const handleSignOut = (event: FormEvent<HTMLFormElement>) => {
    if (!isDirty || confirmedLogout.current) {
      confirmedLogout.current = false;
      storeWorkDraft(null);
      return;
    }
    event.preventDefault();
    confirmLeaveIfDirty(() => {
      confirmedLogout.current = true;
      formRef.current?.requestSubmit();
    });
  };

  return (
    <div className="space-y-2 border-t border-admin-line pt-3">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-lg max-md:h-[var(--ui-touch)] px-2.5 text-xs font-medium text-admin-fg-2 transition-[background-color,color,transform] duration-150 hover:bg-admin-raised hover:text-admin-fg active:scale-[0.985]",
          focusRing,
        )}
      >
        <span className="flex items-center gap-2">
          <AnimatePresence mode="wait" initial={false}>
            {theme === "dark" ? (
              <motion.span
                key="moon"
                initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
                transition={ADMIN_MORPH_TRANSITION}
                className="inline-flex"
              >
                <Moon aria-hidden="true" className="size-3.5 text-admin-accent" />
              </motion.span>
            ) : (
              <motion.span
                key="sun"
                initial={{ rotate: 45, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: -45, opacity: 0, scale: 0.7 }}
                transition={ADMIN_MORPH_TRANSITION}
                className="inline-flex"
              >
                <Sun aria-hidden="true" className="size-3.5 text-admin-accent" />
              </motion.span>
            )}
          </AnimatePresence>
          <span>{theme === "dark" ? "深色工作台" : "浅色工作台"}</span>
        </span>
        <span className="font-admin-mono text-[10px] text-admin-fg-3">
          {theme === "dark" ? "DARK" : "LIGHT"}
        </span>
      </button>

      <div className="flex items-center gap-2 px-1">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-md bg-admin-raised font-admin-mono text-xs font-medium text-admin-fg ring-1 ring-admin-line"
        >
          {name[0]?.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-admin-fg">
          {name}
        </span>
        <Link
          href="/"
          aria-label="查看网站"
          title="查看网站"
          className={iconButtonClass}
          onClick={(event) => {
            guardAdminAction(event, () => {
              if (!isDirty) return true;
              confirmLeaveIfDirty(() => {
                window.location.href = "/";
              });
              return false;
            });
          }}
        >
          <ExternalLink aria-hidden="true" className="size-4" />
        </Link>
        <form ref={formRef} action={logoutAdmin} onSubmit={handleSignOut}>
          <button type="submit" aria-label="退出登录" title="退出登录" className={iconButtonClass}>
            <LogOut aria-hidden="true" className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

function WorkspaceScroll({ view }: { view: string }) {
  const { memory } = useAdminWorkbench();
  useLayoutEffect(() => {
    const remember = view.endsWith(":list") || view === "media";
    const key = "scroll:" + view;
    window.scrollTo({ top: remember ? memory.read(key, 0) : 0, behavior: "instant" });
    return () => {
      if (remember) memory.write(key, window.scrollY);
    };
  }, [memory, view]);
  return null;
}

function WorkbenchViewport() {
  const { route, works, posts, navigate } = useAdminWorkbench();

  let viewKey = route.section as string;
  let content: ReactNode = null;

  if (route.section === "works") {
    if (route.view === "create") {
      viewKey = "works:create";
      content = <WorkEditor key="work-create" mode="create" />;
    } else if (route.view === "edit") {
      viewKey = `works:edit:${route.id}`;
      const work = works.find((item) => item.id === route.id);
      content = work ? (
        <WorkEditor key={work.id} mode="edit" initialWork={work} />
      ) : (
        <AdminEmptyState
          icon={Clapperboard}
          title="未找到该作品"
          description="它可能已被删除，或链接地址不正确。"
          action={
            <Button type="button" size="sm" onClick={() => navigate("/dashboard/works")}>
              返回作品列表
            </Button>
          }
        />
      );
    } else {
      viewKey = "works:list";
      content = <WorksWorkspace initialReorder={route.reorder} />;
    }
  } else if (route.section === "news") {
    if (route.view === "create") {
      viewKey = `news:create:${route.kind}`;
      content =
        route.kind === "article" ? (
          <ArticleEditor key="article-create" />
        ) : (
          <ShortPostEditor key="short-create" />
        );
    } else if (route.view === "edit") {
      viewKey = `news:edit:${route.id}`;
      const post = posts.find((item) => item.id === route.id);
      content = post ? (
        getPostKind(post) === "article" ? (
          <ArticleEditor key={post.id} initialPost={post} />
        ) : (
          <ShortPostEditor key={post.id} initialPost={post} />
        )
      ) : (
        <AdminEmptyState
          icon={Newspaper}
          title="未找到该内容"
          description="它可能已被删除，或链接地址不正确。"
          action={
            <Button type="button" size="sm" onClick={() => navigate("/dashboard/news")}>
              返回动态列表
            </Button>
          }
        />
      );
    } else {
      viewKey = "news:list";
      content = <NewsWorkspace />;
    }
  } else if (route.section === "home") {
    viewKey = "home";
    content = <HomeWorkspace />;
  } else if (route.section === "media") {
    viewKey = "media";
    content = <MediaLibrary />;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={viewKey}
        data-workspace-view={viewKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={ADMIN_PAGE_TRANSITION}
        className="min-w-0"
      >
        <WorkspaceScroll view={viewKey} />
        {content}
      </motion.div>
    </AnimatePresence>
  );
}

function WorkbenchFrame({ userName, children }: { userName?: string | null; children?: ReactNode }) {
  const {
    theme,
    route,
    navigate,
    pendingLeave,
    cancelPendingLeave,
    confirmPendingLeave,
  } = useAdminWorkbench();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMobileNavigationOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [route]);

  function handleMobileNavigationChange(open: boolean) {
    setMobileNavigationOpen(open);
    if (!open) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <div
      data-admin-theme={theme}
      className="min-h-screen bg-admin-canvas text-admin-fg transition-colors duration-200"
    >
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--admin-sidebar-width)] flex-col overflow-y-auto overscroll-contain border-r border-admin-line bg-admin-panel px-3 py-5 transition-colors duration-200 md:flex">
        <AdminBrand className="mb-7 px-2" onClick={() => navigate("/dashboard/works")} />
        <WorkbenchNavigation scope="desktop" />
        <div className="mt-auto pt-4">
          <WorkbenchAccountFooter userName={userName} />
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-admin-line bg-admin-panel/95 px-4 backdrop-blur-md md:hidden">
        <AdminBrand onClick={() => navigate("/dashboard/works")} />
        <Dialog open={mobileNavigationOpen} onOpenChange={handleMobileNavigationChange}>
          <DialogTrigger
            ref={triggerRef}
            aria-label="打开管理员导航"
            className={`grid size-[var(--ui-touch)] place-items-center rounded-md text-admin-fg-2 transition-colors hover:bg-admin-raised hover:text-admin-fg ${focusRing}`}
          >
            <Menu aria-hidden="true" className="size-5" />
          </DialogTrigger>
          <DialogContent
            showCloseButton={false}
            className="inset-y-0 left-0 h-dvh grid-rows-[auto_minmax(min-content,1fr)_auto] content-start w-[min(20rem,calc(100%-3rem))] max-w-none overflow-y-auto overscroll-contain translate-x-0 translate-y-0 rounded-none border-r border-admin-line bg-admin-panel px-3 py-5 text-admin-fg ring-0 sm:max-w-none"
          >
            <div className="flex items-center justify-between px-2">
              <DialogTitle className="font-pixel text-[1.25rem] leading-none text-admin-fg">
                nonacola3
              </DialogTitle>
              <DialogClose
                aria-label="关闭管理员导航"
                className={`grid size-[var(--ui-touch)] place-items-center rounded-md text-admin-fg-2 transition-colors hover:bg-admin-raised hover:text-admin-fg ${focusRing}`}
              >
                <X aria-hidden="true" className="size-5" />
              </DialogClose>
            </div>
            <WorkbenchNavigation
              scope="mobile"
              onNavigate={() => setMobileNavigationOpen(false)}
            />
            <WorkbenchAccountFooter userName={userName} />
          </DialogContent>
        </Dialog>
      </header>

      {/* Unified Full-Width 2K-Ready Canvas */}
      <main className="min-w-0 px-4 py-6 md:ml-[var(--admin-sidebar-width)] md:px-6 md:py-7 lg:px-8">
        <div className="mx-auto w-full max-w-[var(--ui-workbench-max)]">
          <WorkbenchViewport />
          {children}
        </div>
      </main>

      {/* In-App Unsaved Changes Confirmation Dialog (replaces blocking window.confirm) */}
      <Dialog
        open={Boolean(pendingLeave)}
        onOpenChange={(open) => {
          if (!open) cancelPendingLeave();
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl bg-admin-panel text-admin-fg ring-admin-line sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{pendingLeave?.title ?? "放弃未保存的更改？"}</DialogTitle>
            <DialogDescription>
              {pendingLeave?.description ?? "当前页面有尚未保存的修改，离开后这些更改将会丢失。"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-admin-line bg-admin-raised/50">
            <Button type="button" variant="outline" size="sm" className="max-sm:h-[var(--ui-touch)]" onClick={cancelPendingLeave}>
              继续编辑
            </Button>
            <Button type="button" variant="destructive" size="sm" className="bg-admin-danger text-admin-danger-fg hover:bg-admin-danger hover:brightness-110 dark:bg-admin-danger dark:hover:bg-admin-danger max-sm:h-[var(--ui-touch)]" onClick={confirmPendingLeave}>
              {pendingLeave?.confirmLabel ?? "放弃更改"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminWorkbenchShell({
  initialData,
  userName,
  children,
}: {
  initialData: AdminWorkbenchInitialData;
  userName?: string | null;
  children?: ReactNode;
}) {
  return (
    <AdminMotionProvider>
      <AdminWorkbenchProvider initialData={initialData}>
        <WorkbenchFrame userName={userName}>{children}</WorkbenchFrame>
      </AdminWorkbenchProvider>
    </AdminMotionProvider>
  );
}

export function AdminShell({
  children,
  userName,
}: {
  children: ReactNode;
  userName?: string | null;
}) {
  return (
    <AdminMotionProvider>
      <AdminNavigationGuardProvider>
        <div
          data-admin-theme="dark"
          className="min-h-screen bg-admin-canvas text-admin-fg"
        >
          <main className="min-w-0 px-4 py-6 md:ml-[var(--admin-sidebar-width)] md:px-6 md:py-8 lg:px-8">
            <div className="mx-auto w-full max-w-[var(--ui-workbench-max)]">{children}</div>
          </main>
          <span className="sr-only">{userName}</span>
        </div>
      </AdminNavigationGuardProvider>
    </AdminMotionProvider>
  );
}

function AdminBrand({
  className = "",
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
  return (
    <a
      href="/dashboard/works"
      onClick={(event) => {
        if (onClick && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
          event.preventDefault();
          onClick();
        }
      }}
      aria-label="nonacola3 管理后台首页"
      className={cn("inline-flex min-h-10 flex-col justify-center rounded-md", focusRing, className)}
    >
      <span className="block font-pixel text-[1.25rem] leading-none text-admin-fg">nonacola3</span>
      <span className="mt-1 block font-admin-mono text-[10px] tracking-[0.2em] text-admin-fg-3">
        STUDIO
      </span>
    </a>
  );
}
