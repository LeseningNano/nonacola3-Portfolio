export type SiteNoticeValue = { enabled: boolean; text: string; href: string };

export function normalizeSiteNoticeHref(value: string): string | null {
  const href = value.trim();
  if (!href) return "";
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") && !/[\u0000-\u001f\u007f]/.test(href)) return href;
  if (!/^https?:\/\//.test(href)) return null;
  try {
    const url = new URL(href);
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password) return href;
  } catch { /* invalid URL */ }
  return null;
}

export function resolveSiteNotice(record: { enabled: boolean; text: string; href: string } | null): SiteNoticeValue {
  return { enabled: record?.enabled ?? false, text: record?.text.trim() ?? "", href: normalizeSiteNoticeHref(record?.href ?? "") ?? "" };
}

export function getSiteNoticeDismissKey(notice: SiteNoticeValue): string {
  return `server-notice-dismissed:${encodeURIComponent(notice.text)}:${encodeURIComponent(notice.href)}`;
}
