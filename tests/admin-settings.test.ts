import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createSaveableSettingState,
  isSaveableSettingDirty,
  reduceSaveableSettingState,
  resolveHeroSettings,
  resolveShowreelSettings,
  validateHeroDraft,
  validateNoticeDraft,
  validateShowreelDraft,
} from "../lib/admin-settings";
import {
  computePosterFrameSize,
  createHeroPosterUpdate,
  formatStageTimecode,
  resolveHeroMedia,
} from "../lib/hero";
import { heroMutateSchema } from "../lib/schemas";

test("dashboard checks the enabled notice and link before submitting", () => {
  assert.ok(validateNoticeDraft({ enabled: true, text: " ", href: "" }).text);
  assert.ok(validateNoticeDraft({ enabled: true, text: "公告", href: "//example.org" }).href);
  assert.deepEqual(validateNoticeDraft({ enabled: false, text: "", href: "" }), {});
  assert.deepEqual(validateNoticeDraft({ enabled: true, text: "公告", href: "/works" }), {});
});

test("Showreel accepts blank and direct sources and flags a platform URL in file mode", () => {
  const initial = { url: "", posterUrl: "", videoType: "upload" as const };
  assert.deepEqual(validateShowreelDraft(initial), {});
  assert.deepEqual(validateShowreelDraft({ ...initial, url: "/video.mp4" }), {});
  const url = "https://www.youtube.com/watch?v=test";
  assert.match(validateShowreelDraft({ ...initial, url }).url ?? "", /嵌入链接/);
  assert.deepEqual(validateShowreelDraft({ ...initial, url, videoType: "url" }), {});
  assert.ok(validateShowreelDraft({ ...initial, posterUrl: "a".repeat(2001) }).posterUrl);
  assert.ok(validateShowreelDraft({ ...initial, url: "a".repeat(2001) }).url);
});

test("Hero background accepts direct MP4 and WebM with query strings but excludes embedded video", () => {
  const validate = (videoUrl: string) => validateHeroDraft({ videoUrl, posterUrl: "" });
  assert.deepEqual(validate("https://example.org/background.MP4?download=1"), {});
  assert.deepEqual(validate("/cover.webm"), {});
  assert.ok(validate("  ").videoUrl);
  assert.ok(validate("https://www.youtube.com/watch?v=abc").videoUrl);
  assert.ok(validate("https://www.bilibili.com/video/BV123").videoUrl);
});

test("settings reflect the normalized server value after saving", () => {
  const saved = reduceSaveableSettingState(createSaveableSettingState("  text   "), { type: "save-success", value: "text" });
  assert.equal(saved.saved, "text");
  assert.equal(saved.draft, "text");
  assert.equal(isSaveableSettingDirty(saved), false);
});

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
  assert.match(layout, /resolveHeroSettings\(heroRecord\)/);
  assert.match(layout, /resolveShowreelSettings\(showreelRecord\)/);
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

test("computePosterFrameSize caps high-res video frames to maxDimension while preserving aspect ratio", () => {
  assert.deepEqual(computePosterFrameSize(3840, 2160, 1600), { width: 1600, height: 900 });
  assert.deepEqual(computePosterFrameSize(1920, 1080, 1600), { width: 1600, height: 900 });
  assert.deepEqual(computePosterFrameSize(1280, 720, 1600), { width: 1280, height: 720 });
  assert.equal(computePosterFrameSize(0, 1080), null);
  assert.equal(computePosterFrameSize(Number.NaN, 1080), null);
});

test("formatStageTimecode formats video positions as MM:SS.d", () => {
  assert.equal(formatStageTimecode(0), "00:00.0");
  assert.equal(formatStageTimecode(4.26), "00:04.2");
  assert.equal(formatStageTimecode(125.9), "02:05.9");
  assert.equal(formatStageTimecode(-5), "00:00.0");
  assert.equal(formatStageTimecode(Number.NaN), "00:00.0");
});

test("HomeWorkspace enlarges the 16:9 stage monitor and wires frame capture to R2 upload", () => {
  const home = readFileSync(new URL("../components/admin/home-workspace.tsx", import.meta.url), "utf8");
  assert.match(home, /calc\(62vh\*16\/9\)/);
  const capture = readFileSync(new URL("../components/admin/capture-frame.ts", import.meta.url), "utf8");
  assert.doesNotMatch(home, /crossOrigin=/);
  assert.match(home, /await drawPosterFrame\(/);
  assert.match(capture, /frame\.crossOrigin = "anonymous"/);
  assert.match(capture, /\/api\/media\/frame-source/);
  assert.match(home, /canvasToPosterBlob/);
  assert.match(home, /uploadMediaFile/);
  assert.match(home, /截取当前帧为底图/);
  assert.match(home, /从当前视频截帧/);
  assert.match(home, /隐藏 HUD 叠层/);
});

test("settings snapshots agree with the dashboard for missing rows and fallback posters", () => {
  assert.deepEqual(resolveHeroSettings(null), { videoUrl: "", posterUrl: "/hero-poster.webp" });
  assert.deepEqual(resolveHeroSettings({ blobUrl: "/clip.mp4", posterUrl: null }), {
    videoUrl: "/clip.mp4", posterUrl: "/hero-poster.webp",
  });
  assert.deepEqual(resolveShowreelSettings(null), {
    url: "", videoType: "url", posterUrl: "/hero-poster.webp", duration: "",
  });
  assert.deepEqual(resolveShowreelSettings({
    showreelUrl: "/clip.mp4", videoType: "upload", posterUrl: "  ", duration: " 01:20 ",
  }), { url: "/clip.mp4", videoType: "upload", posterUrl: "/hero-poster.webp", duration: "01:20" });
});

test("merging a settings conflict updates the baseline without marking local changes as saved", () => {
  const original = { text: "original", href: "/works" };
  const saved = { text: "new", href: "/works" };
  const draft = { ...saved, href: "/news" };
  const state = reduceSaveableSettingState(createSaveableSettingState(original), { type: "merge", saved, draft });
  assert.deepEqual(state.saved, saved);
  assert.deepEqual(state.draft, draft);
  assert.equal(isSaveableSettingDirty(state), true);
  const reverted = reduceSaveableSettingState(state, { type: "revert-field", field: "href" });
  assert.deepEqual(reverted.draft, saved);
  assert.equal(reverted.status, "clean");
});

test("settings require complete snapshots with valid field types", () => {
  const change = { blobUrl: "/new.mp4" };
  const expected = resolveHeroSettings(null);
  assert.ok(heroMutateSchema.safeParse({ ...change, expected }).success);
  for (const invalid of [{}, { videoUrl: "old" }, { ...expected, posterUrl: null }, { ...expected, id: "extra" }]) {
    assert.equal(heroMutateSchema.safeParse({ ...change, expected: invalid }).success, false);
  }
});
