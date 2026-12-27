import test from "node:test";
import assert from "node:assert/strict";
import { compareEditorText, createEditPayload, editorConflicts, mergeEditorValues } from "../lib/admin-edit";
import { editConditions, saveAdminRecord } from "../lib/admin-record";
import { postUpdateSchema, videoUpdateSchema } from "../lib/schemas";

test("updates carry only the original values of edited fields, with nullable values intact", () => {
  const original = { title: "原题", tag: null, body: "正文", published: false };
  const patch = createEditPayload({ tag: "新标签", published: true }, original);
  assert.deepEqual(patch, { tag: "新标签", published: true, expected: { tag: null, published: false } });
  assert.deepEqual(postUpdateSchema.parse(patch), patch);
  const video = { title: "新标题", expected: { title: "原标题" } };
  assert.deepEqual(videoUpdateSchema.parse(video), video);
  assert.equal(videoUpdateSchema.safeParse({ ...video, expected: { id: "other" } }).success, false);
  assert.equal(postUpdateSchema.safeParse({ ...patch, expected: { body: { contains: "a" } } }).success, false);
});

test("field conditions allow independent edits and safe retries of the same value", () => {
  const guard = editConditions({ title: "本地", tag: null }, { title: "原题", tag: "A", body: "旧正文" });
  assert.deepEqual(guard, [
    { OR: [{ title: "原题" }, { title: "本地" }] },
    { OR: [{ tag: "A" }, { tag: null }] },
  ]);
  assert.deepEqual(editConditions({ title: "旧客户端" }), []);
});

test("the user chooses only competing fields and keeps independent edits from both versions", () => {
  const base = { title: "原题", body: "原文", tag: "", featured: false, order: 1 };
  const mine = { ...base, title: "本地", body: "我的正文", featured: true };
  const latest = { ...base, title: "最新", body: "他人正文", order: 5, tag: "新标签" };
  assert.deepEqual(editorConflicts(base, mine, latest), ["title", "body"]);
  const merged = mergeEditorValues(base, mine, latest, new Set(["body"]));
  assert.deepEqual(merged, { title: "本地", body: "他人正文", order: 5, tag: "新标签", featured: true });
  assert.deepEqual(editorConflicts(latest, merged, latest), []);
  assert.equal(mine.body, "我的正文");
  assert.equal(latest.title, "最新");
});

test("conflict returns a fresh record, deletion returns 404 and other database errors propagate", async () => {
  const missing = async () => { throw { code: "P2025" }; };
  const current = { id: "a", body: "新正文" };
  let rereads = 0, commits = 0;
  const find = async () => { rereads++; return current; };
  const commit = () => { commits++; };
  const saved = await saveAdminRecord(async () => current, find, commit);
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), current);
  assert.equal(rereads, 0);
  const conflict = await saveAdminRecord(missing, find, commit);
  assert.equal(conflict.status, 409);
  assert.deepEqual((await conflict.json()).current, current);
  assert.equal((await saveAdminRecord(missing, async () => null, commit)).status, 404);
  await assert.rejects(saveAdminRecord(async () => { throw new Error("offline"); }, find, commit), /offline/);
  assert.equal(commits, 1);
  assert.equal(rereads, 1);
});

test("comparison keeps both versions intact and locates late edits, emoji and deletions", () => {
  const long = "相同的背景。".repeat(2000);
  const result = compareEditorText(long + "🎥成片", long + "🎞成片");
  assert.deepEqual(result, { before: long, changed: "🎥", after: "成片" });
  assert.deepEqual(compareEditorText("甲乙", "甲丙乙"), { before: "甲", changed: "", after: "乙" });
  const body = "a".repeat(40000);
  const { before, changed, after } = compareEditorText(body, "");
  assert.equal(changed.length, 32);
  assert.equal(before + changed + after, body);
});
