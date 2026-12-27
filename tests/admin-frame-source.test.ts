import assert from "node:assert/strict";
import test from "node:test";
import { frameLibraryBase, readFrameSource } from "../lib/admin-frame-source";
import { resolveFrameKey } from "../lib/admin-media-source";

const origin = "https://library.example.org/media";
const requestFor = (key: string, range?: string) => new Request(
  "http://localhost/api/media/frame-source?key=" + encodeURIComponent(key),
  { headers: range ? { Range: range } : {} },
);

test("a managed video is ready for capture before the file list arrives", () => {
  const base = frameLibraryBase(' "library.example.org/media/" ');
  assert.equal(base, origin);
  const video = origin + "/uploads/featured/hero.mp4";
  assert.equal(resolveFrameKey(video, base), "uploads/featured/hero.mp4");
  assert.equal(resolveFrameKey(video + "?t=1#t=12", base), "uploads/featured/hero.mp4");
  for (const url of [
    "https://library.example.org/uploads/hero.mp4",
    "https://library.example.org:123/media/uploads/hero.mp4",
    "https://other.example.org/media/uploads/hero.mp4",
    origin + "/uploads/../private.mp4",
    origin + "/uploads/cover.png",
    origin + "/uploads/%2Fhero.mp4",
  ]) {
    assert.equal(resolveFrameKey(url, base), undefined);
  }
  const alias = [{ url: "https://cdn.example.org/bg.mp4", pathname: "uploads/bg.mp4" }];
  assert.equal(resolveFrameKey(alias[0].url, base, alias), "uploads/bg.mp4");
  assert.equal(resolveFrameKey("/uploads/test.mp4", null), undefined);
});

test("only the public HTTPS base path is sent to the dashboard", () => {
  for (const value of ["", "http://example.org", "https://user:pass@example.org", origin + "?token=test", origin + "#tag"]) {
    assert.equal(frameLibraryBase(value), null);
  }
});

test("frame loading streams a byte range from the configured public media path only", async () => {
  const request = requestFor("uploads/hero.mp4", "bytes=10-12");
  let called = false;
  const response = await readFrameSource(request, origin, async (url, options) => {
    called = true;
    assert.equal(url, origin + "/uploads/hero.mp4");
    assert.equal(options?.redirect, "error");
    assert.equal(options?.signal, request.signal);
    assert.equal(new Headers(options?.headers).get("range"), "bytes=10-12");
    return new Response("abc", { status: 206, headers: {
      "Content-Range": "bytes 10-12/20", "Content-Length": "3", "Set-Cookie": "ignored=1",
    } });
  });
  assert.ok(called);
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), "bytes 10-12/20");
  assert.equal(response.headers.get("content-length"), "3");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(response.headers.get("content-type"), "video/mp4");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(await response.text(), "abc");
});

test("invalid file names, paths, types, origins and multiple ranges never contact storage", async () => {
  let calls = 0;
  const shouldNotRun = async () => { calls++; return new Response("unexpected"); };
  for (const key of ["", "other/movie.mp4", "uploads/../private.mp4", "uploads/thumb.png", "https://other.example/movie.mp4"]) {
    assert.equal((await readFrameSource(requestFor(key), origin, shouldNotRun)).status, 400);
  }
  const key = "uploads/clip.webm";
  assert.equal((await readFrameSource(requestFor(key, "bytes=0-3,6-8"), origin, shouldNotRun)).status, 416);
  assert.equal((await readFrameSource(requestFor(key), "http://example.org", shouldNotRun)).status, 503);
  assert.equal(calls, 0);
});

test("frame source returns a missing video or failed storage response without forwarding its body", async () => {
  for (const status of [404, 416, 500]) {
    const response = await readFrameSource(requestFor("uploads/bg.webm"), origin,
      async () => new Response("storage details", { status }));
    assert.equal(response.status, status === 500 ? 502 : status);
    assert.equal(await response.text(), "");
  }
});
