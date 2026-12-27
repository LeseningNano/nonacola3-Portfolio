"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { MediaFile } from "@/lib/admin-media";
import { parseAdminRoute, type AdminRoute } from "@/lib/admin-navigation";
import type { SiteNoticeValue } from "@/lib/site-notice";
import type { PostItem, Video } from "@/lib/types";

export type AdminTheme = "dark" | "light";

export type HeroSettingsValue = {
  videoUrl: string;
  posterUrl: string;
};

export type ShowreelValue = {
  url: string;
  videoType: "url" | "upload";
  posterUrl: string;
  duration: string;
};

export type AdminMediaInventory = {
  count: number;
  totalSize: number;
  totalSizeMB: string;
  files: MediaFile[];
};

export type AdminWorkbenchInitialData = {
  works: Video[];
  posts: PostItem[];
  frameLibraryBase: string | null;
  hero: HeroSettingsValue;
  showreel: ShowreelValue;
  notice: SiteNoticeValue;
};

type PendingAction = {
  proceed: () => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
};

function createWorkspaceMemory() {
  const values = new Map<string, unknown>();
  return {
    read<T>(key: string, fallback: T): T {
      return values.has(key) ? values.get(key) as T : fallback;
    },
    write(key: string, value: unknown) {
      values.set(key, value);
    },
  };
}

type AdminWorkbenchContextValue = {
  memory: ReturnType<typeof createWorkspaceMemory>;
  // Data store
  works: Video[];
  setWorks: React.Dispatch<React.SetStateAction<Video[]>>;
  upsertWork: (work: Video) => void;
  removeWork: (id: string) => void;

  posts: PostItem[];
  setPosts: React.Dispatch<React.SetStateAction<PostItem[]>>;
  upsertPost: (post: PostItem) => void;
  removePost: (id: string) => void;

  frameLibraryBase: string | null;
  hero: HeroSettingsValue;
  setHero: (hero: HeroSettingsValue) => void;

  showreel: ShowreelValue;
  setShowreel: (showreel: ShowreelValue) => void;

  notice: SiteNoticeValue;
  setNotice: (notice: SiteNoticeValue) => void;

  // Shared R2 media inventory cache
  mediaInventory: AdminMediaInventory | null;
  mediaLoading: boolean;
  mediaRefreshing: boolean;
  mediaError: string | null;
  refreshMediaInventory: (options?: { silent?: boolean; reusePending?: boolean }) => Promise<void>;
  setMediaInventory: React.Dispatch<React.SetStateAction<AdminMediaInventory | null>>;

  // SPA navigation with URL sync (0ms switch)
  pathname: string;
  search: string;
  route: AdminRoute;
  navigate: (href: string, options?: { replace?: boolean; bypassGuard?: boolean }) => void;

  // Central unsaved-changes guard (in-app dialog)
  isDirty: boolean;
  setViewDirty: (dirty: boolean) => void;
  confirmLeaveIfDirty: (onProceed: () => void) => void;
  requestDiscard: (action: PendingAction) => void;
  pendingLeave: PendingAction | null;
  cancelPendingLeave: () => void;
  confirmPendingLeave: () => void;

  // Theme
  theme: AdminTheme;
  toggleTheme: () => void;
};

const THEME_STORAGE_KEY = "nonacola3-admin-theme";

const AdminWorkbenchContext = createContext<AdminWorkbenchContextValue | null>(null);

function splitHref(href: string): { pathname: string; search: string } {
  const [rawPath, rawSearch] = href.split("?");
  return {
    pathname: rawPath || "/dashboard/works",
    search: rawSearch ? `?${rawSearch}` : "",
  };
}

export function AdminWorkbenchProvider({
  initialData,
  children,
}: {
  initialData: AdminWorkbenchInitialData;
  children: ReactNode;
}) {
  const nextPathname = usePathname() || "/dashboard/works";
  const initialSearch = useSearchParams().toString();
  const [locationState, setLocationState] = useState(() => ({
    pathname: nextPathname,
    search: initialSearch ? "?" + initialSearch : "",
  }));
  const [memory] = useState(createWorkspaceMemory);

  const [works, setWorks] = useState<Video[]>(initialData.works);
  const [posts, setPosts] = useState<PostItem[]>(initialData.posts);
  const [hero, setHero] = useState<HeroSettingsValue>(initialData.hero);
  const [showreel, setShowreel] = useState<ShowreelValue>(initialData.showreel);
  const [notice, setNotice] = useState<SiteNoticeValue>(initialData.notice);

  const [mediaInventory, setMediaInventory] = useState<AdminMediaInventory | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaRefreshing, setMediaRefreshing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const mediaAbortRef = useRef<AbortController | null>(null);
  const mediaHasLoadedRef = useRef(false);

  const [theme, setTheme] = useState<AdminTheme>("dark");
  const [isDirty, setIsDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<PendingAction | null>(null);
  const dirtyRef = useRef(false);
  const historyIndex = useRef(0);
  const setViewDirty = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
    setIsDirty(dirty);
  }, []);

  // Sync persisted theme on mount
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === "light" || stored === "dark") {
          setTheme(stored);
        }
      } catch {
        // Ignore storage access errors
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: AdminTheme = current === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  // Tag only this workbench's entries. Restore the current entry while the
  // dialog is open so cancellation also preserves the Forward stack.
  useEffect(() => {
    const history = window.history;
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const index = history.state?.adminIndex;
    if (typeof index === "number") historyIndex.current = index;
    else history.replaceState({ ...history.state, adminIndex: 0 }, "", window.location.href);
    let restoring = false;
    const onPopState = (event: PopStateEvent) => {
      const target = event.state?.adminIndex;
      if (restoring && target === historyIndex.current) {
        restoring = false;
        return;
      }
      const delta = typeof target === "number" ? target - historyIndex.current : 0;
      if (dirtyRef.current && delta !== 0) {
        restoring = true;
        history.go(-delta);
        setPendingLeave({
          proceed: () => {
            setViewDirty(false);
            history.go(delta);
          },
        });
        return;
      }
      if (typeof target === "number") historyIndex.current = target;
      setLocationState({ pathname: window.location.pathname, search: window.location.search });
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      history.scrollRestoration = previousRestoration;
    };
  }, [setViewDirty]);

  // Browser tab close warning when dirty
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const confirmLeaveIfDirty = useCallback((onProceed: () => void) => {
    if (!dirtyRef.current) {
      onProceed();
      return;
    }
    setPendingLeave({
      proceed: () => {
        setViewDirty(false);
        onProceed();
      },
    });
  }, [setViewDirty]);

  const cancelPendingLeave = useCallback(() => setPendingLeave(null), []);
  const confirmPendingLeave = useCallback(() => {
    setPendingLeave(null);
    pendingLeave?.proceed();
  }, [pendingLeave]);

  const navigate = useCallback(
    (href: string, options?: { replace?: boolean; bypassGuard?: boolean }) => {
      const next = splitHref(href);
      const url = next.pathname + next.search;
      if (window.location.pathname + window.location.search === url) return;
      const execute = () => {
        if (options?.replace) {
          window.history.replaceState({ adminIndex: historyIndex.current }, "", url);
        } else {
          historyIndex.current += 1;
          window.history.pushState({ adminIndex: historyIndex.current }, "", url);
        }
        setLocationState(next);
      };
      if (options?.bypassGuard) execute();
      else confirmLeaveIfDirty(execute);
    },
    [confirmLeaveIfDirty],
  );

  const upsertWork = useCallback((work: Video) => {
    setWorks((current) => {
      const idx = current.findIndex((item) => item.id === work.id);
      if (idx >= 0) {
        const next = [...current];
        next[idx] = work;
        return next;
      }
      return [work, ...current];
    });
  }, []);

  const removeWork = useCallback((id: string) => {
    setWorks((current) => current.filter((item) => item.id !== id));
  }, []);

  const upsertPost = useCallback((post: PostItem) => {
    setPosts((current) => {
      const idx = current.findIndex((item) => item.id === post.id);
      if (idx >= 0) {
        const next = [...current];
        next[idx] = post;
        return next;
      }
      return [post, ...current];
    });
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((current) => current.filter((item) => item.id !== id));
  }, []);

  const refreshMediaInventory = useCallback(async (options?: { silent?: boolean; reusePending?: boolean }) => {
    if (options?.reusePending && mediaAbortRef.current && !mediaAbortRef.current.signal.aborted) return;
    mediaAbortRef.current?.abort();
    const controller = new AbortController();
    mediaAbortRef.current = controller;

    if (!mediaHasLoadedRef.current && !options?.silent) {
      setMediaLoading(true);
    }
    setMediaRefreshing(true);
    setMediaError(null);

    try {
      const response = await fetch("/api/blob-usage", { signal: controller.signal });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof payload.error === "string" && payload.error
            ? payload.error
            : "无法读取媒体库",
        );
      }
      const data = (await response.json()) as Partial<AdminMediaInventory>;
      if (
        !Array.isArray(data.files) ||
        typeof data.count !== "number" ||
        typeof data.totalSizeMB !== "string"
      ) {
        throw new Error("媒体库返回了无效数据");
      }
      if (controller.signal.aborted) return;
      mediaHasLoadedRef.current = true;
      setMediaInventory({
        count: data.count,
        totalSize: data.totalSize ?? 0,
        totalSizeMB: data.totalSizeMB,
        files: data.files,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setMediaError(error instanceof Error ? error.message : "操作失败，请稍后重试。");
    } finally {
      if (mediaAbortRef.current === controller) {
        mediaAbortRef.current = null;
        setMediaLoading(false);
        setMediaRefreshing(false);
      }
    }
  }, []);

  const route = useMemo(
    () => parseAdminRoute(locationState.pathname, locationState.search),
    [locationState.pathname, locationState.search],
  );

  // 媒体页自己刷新清单，进入时取消其他页面的预取，避免旧响应覆盖新数据。
  const inLibrary = route.section === "media";
  useEffect(() => {
    if (inLibrary) {
      mediaAbortRef.current?.abort();
      return;
    }
    if (mediaInventory) return;
    const timer = window.setTimeout(() => {
      if (!mediaAbortRef.current) {
        void refreshMediaInventory({ silent: true });
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [inLibrary, mediaInventory, refreshMediaInventory]);

  useEffect(() => () => mediaAbortRef.current?.abort(), []);

  const value = useMemo<AdminWorkbenchContextValue>(
    () => ({
      memory,
      works,
      setWorks,
      upsertWork,
      removeWork,
      posts,
      setPosts,
      upsertPost,
      removePost,
      frameLibraryBase: initialData.frameLibraryBase,
      hero,
      setHero,
      showreel,
      setShowreel,
      notice,
      setNotice,
      mediaInventory,
      mediaLoading,
      mediaRefreshing,
      mediaError,
      refreshMediaInventory,
      setMediaInventory,
      pathname: locationState.pathname,
      search: locationState.search,
      route,
      navigate,
      isDirty,
      setViewDirty,
      requestDiscard: setPendingLeave,
      confirmLeaveIfDirty,
      pendingLeave,
      cancelPendingLeave,
      confirmPendingLeave,
      theme,
      toggleTheme,
    }),
    [
      memory,
      setViewDirty,
      works,
      upsertWork,
      removeWork,
      posts,
      upsertPost,
      removePost,
      initialData.frameLibraryBase,
      hero,
      showreel,
      notice,
      mediaInventory,
      mediaLoading,
      mediaRefreshing,
      mediaError,
      refreshMediaInventory,
      locationState.pathname,
      locationState.search,
      route,
      navigate,
      isDirty,
      confirmLeaveIfDirty,
      pendingLeave,
      cancelPendingLeave,
      confirmPendingLeave,
      theme,
      toggleTheme,
    ],
  );

  return (
    <AdminWorkbenchContext.Provider value={value}>
      {children}
    </AdminWorkbenchContext.Provider>
  );
}

export function useAdminWorkbench(): AdminWorkbenchContextValue {
  const ctx = useContext(AdminWorkbenchContext);
  if (!ctx) {
    throw new Error("useAdminWorkbench must be used inside AdminWorkbenchProvider");
  }
  return ctx;
}

export function useOptionalAdminWorkbench(): AdminWorkbenchContextValue | null {
  return useContext(AdminWorkbenchContext);
}


// The memory belongs to the signed-in layout. Never persist queries to URLs or disk.
export function useWorkspaceState<T>(key: string, fallback: T) {
  const memory = useOptionalAdminWorkbench()?.memory;
  const [value, setValue] = useState<T>(() => memory ? memory.read(key, fallback) : fallback);
  useEffect(() => {
    memory?.write(key, value);
  }, [key, memory, value]);
  return [value, setValue] as const;
}
