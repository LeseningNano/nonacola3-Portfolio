import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
} from "../lib/admin-settings";
import { createHeroPosterUpdate, resolveHeroMedia } from "../lib/hero";
import { heroMutateSchema } from "../lib/schemas";

test("Hero media falls back to the bundled poster", () => {
  assert.deepEqual(resolveHeroMedia({ blobUrl: "https://example.com/hero.mp4", posterUrl: null }), {
    blobUrl: "https://example.com/hero.mp4",
    posterUrl: "/hero-poster.webp",
  });
  assert.equal(resolveHeroMedia({ blobUrl: "hero.mp4", posterUrl: "   " })?.posterUrl, "/hero-poster.webp");
  assert.equal(resolveHeroMedia(null), null);
});

test("Hero mutation allows poster changes while preserving legacy omissions", () => {
  assert.equal(heroMutateSchema.safeParse({ blobUrl: "https://example.com/hero.mp4" }).success, true);
  assert.equal(heroMutateSchema.safeParse({ blobUrl: "https://example.com/hero.mp4", posterUrl: "https://example.com/poster.webp" }).success, true);
  assert.deepEqual(createHeroPosterUpdate(undefined), {});
  assert.deepEqual(createHeroPosterUpdate("   "), { posterUrl: null });
});

test("Home and Works workspaces reuse MediaField for Hero and Showreel while legacy settings redirects", () => {
  const home = readFileSync(new URL("../components/admin/home-workspace.tsx", import.meta.url), "utf8");
  const works = readFileSync(new URL("../components/admin/works-workspace.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/(admin)/dashboard/layout.tsx", import.meta.url), "utf8");
  const legacySettings = readFileSync(new URL("../app/(admin)/dashboard/settings/page.tsx", import.meta.url), "utf8");

  assert.match(home, /MediaField/);
  assert.match(home, /kind="video"/);
  assert.match(home, /accept="video\/mp4,video\/webm"/);
  assert.match(home, /kind="image"/);
  assert.match(home, /\/api\/hero/);
  assert.match(home, /DEFAULT_HERO_POSTER_URL/);
  assert.match(home, /实时首页 HUD 氛围预览/);
  assert.doesNotMatch(home, /@vercel\/blob\/client/);

  assert.match(works, /Showreel/);
  assert.match(works, /\/api\/showreel/);
  assert.match(works, /MediaField/);
  assert.match(layout, /posterUrl/);
  assert.match(layout, /DEFAULT_HERO_POSTER_URL/);
  assert.match(legacySettings, /redirect\("\/dashboard\/home"\)/);
});

test("failed Hero save retains both video and poster drafts", () => {
  const initial = createSaveableSettingState({ videoUrl: "old.mp4", posterUrl: "old.webp" });
  const changed = reduceSaveableSettingState(initial, {
    type: "change",
    value: { videoUrl: "new.mp4", posterUrl: "new.webp" },
  });
  const failed = reduceSaveableSettingState(reduceSaveableSettingState(changed, { type: "save-start" }), {
    type: "save-error",
    message: "network",
  });

  assert.deepEqual(failed.draft, { videoUrl: "new.mp4", posterUrl: "new.webp" });
  assert.deepEqual(failed.saved, { videoUrl: "old.mp4", posterUrl: "old.webp" });
  assert.equal(isSaveableSettingDirty(failed), true);
  assert.equal(isSaveableSettingDirty(reduceSaveableSettingState(failed, { type: "save-success" })), false);
});

test("failed settings save preserves the selected draft value", () => {
  const initial = createSaveableSettingState("saved.mp4");
  const dirty = reduceSaveableSettingState(initial, { type: "change", value: "selected.mp4" });
  const saving = reduceSaveableSettingState(dirty, { type: "save-start" });
  const failed = reduceSaveableSettingState(saving, { type: "save-error", message: "保存失败" });

  assert.equal(failed.saved, "saved.mp4");
  assert.equal(failed.draft, "selected.mp4");
  assert.equal(failed.status, "error");
});

test("successful settings save adopts the current draft as saved", () => {
  const initial = createSaveableSettingState("saved.mp4");
  const dirty = reduceSaveableSettingState(initial, { type: "change", value: "selected.mp4" });
  const saved = reduceSaveableSettingState(dirty, { type: "save-success" });

  assert.equal(saved.saved, "selected.mp4");
  assert.equal(saved.draft, "selected.mp4");
  assert.equal(saved.status, "saved");
});

test("reverting one slot restores only that field and returns to clean when nothing else changed", () => {
  const initial = createSaveableSettingState({ videoUrl: "old.mp4", posterUrl: "old.webp" });
  const both = reduceSaveableSettingState(initial, { type: "change", value: { videoUrl: "new.mp4", posterUrl: "new.webp" } });
  const posterReverted = reduceSaveableSettingState(both, { type: "revert-field", field: "posterUrl" });
  assert.deepEqual(posterReverted.draft, { videoUrl: "new.mp4", posterUrl: "old.webp" });
  assert.equal(posterReverted.status, "dirty");
  const allReverted = reduceSaveableSettingState(posterReverted, { type: "revert-field", field: "videoUrl" });
  assert.deepEqual(allReverted.draft, allReverted.saved);
  assert.equal(allReverted.status, "clean");
});

test("choosing the saved value again is not a pending change", () => {
  const initial = createSaveableSettingState({ videoUrl: "old.mp4", posterUrl: "old.webp" });
  const changed = reduceSaveableSettingState(initial, { type: "change", value: { videoUrl: "new.mp4", posterUrl: "old.webp" } });
  const back = reduceSaveableSettingState(changed, { type: "change", value: { videoUrl: "old.mp4", posterUrl: "old.webp" } });
  assert.equal(back.status, "clean");
  assert.equal(isSaveableSettingDirty(back), false);
});

test("revert is ignored while saving", () => {
  const saving = reduceSaveableSettingState(
    reduceSaveableSettingState(createSaveableSettingState({ videoUrl: "a", posterUrl: "b" }), { type: "change", value: { videoUrl: "c", posterUrl: "b" } }),
    { type: "save-start" },
  );
  assert.equal(reduceSaveableSettingState(saving, { type: "revert-field", field: "videoUrl" }), saving);
});

test("hero API route must not force-static so PUT requireAdmin can read session cookies", () => {
  const heroRoute = readFileSync(new URL("../app/api/hero/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(
    heroRoute,
    /export\s+const\s+dynamic\s*=\s*["']force-static["']/,
    "dynamic = 'force-static' zeroes out cookies() and headers() in PUT handlers and makes requireAdmin() return 401 Unauthorized",
  );
  assert.match(heroRoute, /requireAdmin\(\)/);
  assert.match(heroRoute, /s-maxage=86400/);
});
