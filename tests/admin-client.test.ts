import assert from "node:assert/strict";
import test from "node:test";
import { confirmAdminWrite, readSavedPost, readSavedWork, readSettingResult, readWorkList, EditConflict } from "../lib/admin-client";
import { postVisibilitySchema } from "../lib/schemas";

test("publication status changes can never contain editable content", () => {
  for (const published of [true, false]) {
    assert.deepEqual(postVisibilitySchema.parse({ published }), { published });
    for (const field of ["title", "body", "tag"]) {
      assert.equal(postVisibilitySchema.safeParse({ published, [field]: "old" }).success, false);
    }
  }
  for (const value of [{}, null, { published: "false" }, { published: 0 }]) {
    assert.equal(postVisibilitySchema.safeParse(value).success, false);
  }
});

test("save and delete require the API's acknowledgement, including after session expiry", async () => {
  const confirm = (response: Response) => confirmAdminWrite(response, "仍未保存");
  await confirm(Response.json({ success: true }));
  for (const data of ["<html>登录</html>", "{}", "null", '{"success":false}', '{"success":"true"}']) {
    await assert.rejects(confirm(new Response(data)), /仍未保存/);
  }
  await assert.rejects(confirm(new Response("", { status: 401 })), /重新登录/);
  await assert.rejects(confirm(new Response("", { status: 403 })), /没有操作权限/);
  await assert.rejects(confirm(Response.json({ error: "操作失败" }, { status: 409 })), /操作失败/);
  await assert.rejects(confirm(new Response("failed", { status: 500 })), /仍未保存/);
});

const createdAt = "2026-08-30T00:00:00.000Z";
const post = { id: "current", title: null, body: "内容", tag: null, published: false, createdAt };
const work = {
  id: "current", title: "标题", category: "PV", embedUrl: "/video.mp4", description: null,
  thumbnail: null, summary: null, role: null, tools: null, date: null, order: 0, featured: false,
  createdAt, updatedAt: createdAt,
};

test("editors reject a partial, malformed or mismatched receipt before replacing a draft", async () => {
  const read = (item: unknown) => readSavedPost(Response.json(item), "current");
  assert.deepEqual(await read(post), post);
  for (const item of [{ ...post, id: "other" }, { ...post, published: null }, { ...post, body: null },
    { ...post, createdAt: "yesterday" }, { id: "current" }, { id: 5 }, {}, null]) {
    await assert.rejects(read(item), /未能确认/);
  }
  await assert.rejects(readSavedPost(new Response("unauthorized", { status: 401 })), /重新登录/);
  assert.deepEqual(await readSavedWork(Response.json(work)), work);
  for (const item of [{ id: work.id }, { ...work, date: "invalid" }, { ...work, featured: 1 },
    { ...work, embedUrl: null }, { ...work, tools: [] }, { ...work, order: null }]) {
    await assert.rejects(readSavedWork(Response.json(item)), /未能确认/);
  }
});

test("only complete server snapshots of the same item can open conflict review", async () => {
  const conflict = (current: unknown) => Response.json({ current }, { status: 409 });
  await assert.rejects(readSavedPost(conflict(post), post.id), EditConflict);
  await assert.rejects(readSavedWork(conflict(work), work.id), EditConflict);
  await assert.rejects(readSavedPost(conflict(post), "other"), /未能确认/);
  await assert.rejects(readSavedWork(conflict(post), post.id), /未能确认/);
  await assert.rejects(readSavedPost(conflict({ id: post.id }), post.id), /未能确认/);
});

test("reloading an order never replaces the local list with duplicate or invalid records", async () => {
  assert.deepEqual(await readWorkList(Response.json([work])), [work]);
  for (const value of [[work, work], [{ id: "partial" }], [null], {}, null]) {
    await assert.rejects(readWorkList(Response.json(value)), /无法加载最新/);
  }
});

test("settings accept an identical retry and distinguish genuine conflicts from partial responses", async () => {
  const requested = { text: "hello", enabled: true, href: "/news" };
  const changed = { ...requested, text: "newer" };
  for (const status of [200, 409]) {
    const ok = await readSettingResult(Response.json({ success: true, current: requested }, { status }), requested);
    assert.deepEqual(ok, { saved: true, current: requested });
    for (const current of [null, {}, { ...requested, enabled: "true" }, { ...requested, extra: true }]) {
      await assert.rejects(readSettingResult(Response.json({ success: true, current }, { status }), requested));
    }
  }
  const conflict = await readSettingResult(Response.json({ current: changed }, { status: 409 }), requested);
  assert.deepEqual(conflict, { saved: false, current: changed });
  await assert.rejects(readSettingResult(Response.json({ success: true, current: changed }), requested));
  await assert.rejects(readSettingResult(Response.json({ success: true }), requested));
  await assert.rejects(readSettingResult(Response.json({ current: requested }), requested));
  await assert.rejects(readSettingResult(Response.json({}, { status: 401 }), requested), /登录已过期/);
});
