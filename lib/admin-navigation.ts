export const ADMIN_NAV_ITEMS = [
  { id: "works", label: "作品", href: "/dashboard/works" },
  { id: "news", label: "动态", href: "/dashboard/news" },
  { id: "home", label: "首页", href: "/dashboard/home" },
  { id: "media", label: "媒体库", href: "/dashboard/media" },
] as const;

export type AdminNavItem = (typeof ADMIN_NAV_ITEMS)[number];
export type AdminNavItemId = AdminNavItem["id"];

export const ADMIN_NAV_GROUPS = [
  { label: "内容", items: [ADMIN_NAV_ITEMS[0], ADMIN_NAV_ITEMS[1]] },
  { label: "站点", items: [ADMIN_NAV_ITEMS[2], ADMIN_NAV_ITEMS[3]] },
] as const;

export type AdminRoute =
  | { section: "works"; view: "list"; reorder: boolean }
  | { section: "works"; view: "create" }
  | { section: "works"; view: "edit"; id: string }
  | { section: "news"; view: "list" }
  | { section: "news"; view: "create"; kind: "short" | "article" }
  | { section: "news"; view: "edit"; id: string }
  | { section: "home" }
  | { section: "media" };

export function parseAdminRoute(pathname: string, search = ""): AdminRoute {
  const cleanPath = pathname.replace(/\/+$/, "") || "/dashboard/works";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

  if (cleanPath === "/dashboard/works/new") {
    return { section: "works", view: "create" };
  }
  if (cleanPath === "/dashboard/works/order") {
    return { section: "works", view: "list", reorder: true };
  }
  const workEditMatch = cleanPath.match(/^\/dashboard\/works\/([^/]+)\/edit$/);
  if (workEditMatch) {
    return { section: "works", view: "edit", id: decodeURIComponent(workEditMatch[1]) };
  }
  if (cleanPath === "/dashboard/works") {
    return { section: "works", view: "list", reorder: params.get("reorder") === "1" };
  }

  if (cleanPath === "/dashboard/news/new") {
    const kind = params.get("type") === "article" ? "article" : "short";
    return { section: "news", view: "create", kind };
  }
  const newsEditMatch = cleanPath.match(/^\/dashboard\/news\/([^/]+)\/edit$/);
  if (newsEditMatch) {
    return { section: "news", view: "edit", id: decodeURIComponent(newsEditMatch[1]) };
  }
  if (cleanPath === "/dashboard/news") {
    return { section: "news", view: "list" };
  }

  if (cleanPath === "/dashboard/home" || cleanPath === "/dashboard/settings") {
    return { section: "home" };
  }
  if (cleanPath === "/dashboard/media") {
    return { section: "media" };
  }

  return { section: "works", view: "list", reorder: false };
}

type PreventableNavigationEvent = {
  preventDefault: () => void;
};

export function guardAdminAction(
  event: PreventableNavigationEvent,
  confirmNavigation?: () => boolean,
) {
  if (confirmNavigation && !confirmNavigation()) event.preventDefault();
}

export function isAdminPath(pathname: string) {
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/") || pathname === "/login" ||
    pathname === "/videos/new" || /^\/videos\/[^/]+\/edit$/.test(pathname);
}

export function getActiveAdminItem(pathname: string): AdminNavItemId | null {
  if (pathname === "/dashboard/settings" || pathname.startsWith("/dashboard/settings/")) {
    return "home";
  }
  return ADMIN_NAV_ITEMS.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))?.id ?? null;
}

// Dashboard dates use the site's time zone on both the server and the client.
const adminDate = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
});

export function formatAdminDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return adminDate.formatToParts(date).filter((part) => part.type !== "literal").map((part) => part.value).join(".");
}
