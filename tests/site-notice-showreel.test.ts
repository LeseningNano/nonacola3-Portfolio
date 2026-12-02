import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getSiteNoticeDismissKey, normalizeSiteNoticeHref, resolveSiteNotice } from "../lib/site-notice";
import { createShowreelMetaUpdate, resolveShowreel } from "../lib/showreel";
import { siteNoticeMutateSchema, showreelMutateSchema } from "../lib/schemas";

test("notice resolves defaults, validates safe links, and changes dismissal key with content", () => {
  assert.deepEqual(resolveSiteNotice(null), { enabled: false, text: "", href: "" });
  assert.equal(normalizeSiteNoticeHref(" /news/update "), "/news/update");
  for (const unsafe of ["//evil.test", "javascript:alert(1)", "data:text/html,x", "https://user:pass@example.com", "/\\evil.test", "http:/example.com"]) {
    assert.equal(normalizeSiteNoticeHref(unsafe), null);
    assert.equal(siteNoticeMutateSchema.safeParse({ enabled: true, text: "Hello", href: unsafe }).success, false);
  }
  assert.equal(siteNoticeMutateSchema.safeParse({ enabled: true, text: "  ", href: "" }).success, false);
  assert.notEqual(getSiteNoticeDismissKey({ enabled: true, text: "A", href: "" }), getSiteNoticeDismissKey({ enabled: true, text: "B", href: "" }));
});

test("showreel uses poster fallback and preserves metadata omitted by older clients", () => {
  assert.deepEqual(resolveShowreel(null), { showreelUrl: "", videoType: "url", posterUrl: "/hero-poster.webp", duration: "" });
  assert.deepEqual(createShowreelMetaUpdate(undefined, undefined), {});
  assert.deepEqual(createShowreelMetaUpdate(" https://example.com/poster.webp ", " 01:03 "), { posterUrl: "https://example.com/poster.webp", duration: "01:03" });
  assert.equal(showreelMutateSchema.safeParse({ showreelUrl: "x", posterUrl: "/poster.webp", duration: "01:03" }).success, true);
});

test("notice API invalidates its cache and homepage after an admin update", () => {
  const route = readFileSync(new URL("../app/api/notice/route.ts", import.meta.url), "utf8");
  const settings = readFileSync(new URL("../components/admin/page-settings.tsx", import.meta.url), "utf8");
  assert.match(route, /await requireAdmin\(\)/);
  assert.match(route, /siteNoticeMutateSchema\.safeParse/);
  assert.match(route, /db\.siteNotice\.upsert/);
  assert.match(route, /revalidateTag\("notice", \{ expire: 0 \}\)/);
  assert.match(route, /revalidatePath\("\/"\)/);
  assert.match(route, /s-maxage=300, stale-while-revalidate=60/);
  assert.match(settings, /首页公告横幅/);
  assert.match(settings, /\/api\/notice/);
  assert.match(settings, /isSaveableSettingDirty\(noticeState\)/);
});
