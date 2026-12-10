import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { optimizeThumbnail, prepareMediaUploadFile } from "../lib/optimize-thumbnail";

test("thumbnail optimizer keeps default settings and accepts upload settings", async () => {
  const priorBitmap = globalThis.createImageBitmap;
  const priorDocument = globalThis.document;
  const calls: Array<{ width: number; height: number; quality: number }> = [];
  let closed = 0;
  globalThis.createImageBitmap = (async () => ({ width: 2000, height: 1000, close: () => { closed++; } })) as typeof createImageBitmap;
  globalThis.document = { createElement: () => {
    const canvas = {
      width: 0, height: 0,
      getContext: () => ({ drawImage: () => {} }),
      toBlob: (callback: (blob: Blob) => void, _type: string, quality: number) => {
        calls.push({ width: canvas.width, height: canvas.height, quality });
        callback(new Blob(["small"], { type: "image/webp" }));
      },
    };
    return canvas;
  } } as unknown as Document;
  try {
    const original = new File([new Uint8Array(100)], "photo.png", { type: "image/png" });
    const thumbnail = await optimizeThumbnail(original);
    assert.equal(thumbnail.name, "photo.webp");
    assert.deepEqual(calls[0], { width: 960, height: 480, quality: 0.8 });
    const upload = await prepareMediaUploadFile(original, "image");
    assert.equal(upload.name, "photo.webp");
    assert.deepEqual(calls[1], { width: 1600, height: 800, quality: 0.82 });
    assert.equal(closed, 2);
    assert.equal(await prepareMediaUploadFile(original, "video"), original);
  } finally {
    globalThis.createImageBitmap = priorBitmap;
    globalThis.document = priorDocument;
  }
});

test("upload preparation keeps GIF, larger conversion, and unsupported browser originals", async () => {
  const gif = new File(["gif"], "animated.gif", { type: "image/gif" });
  assert.equal(await prepareMediaUploadFile(gif, "image"), gif);
  const priorBitmap = globalThis.createImageBitmap;
  const priorDocument = globalThis.document;
  globalThis.createImageBitmap = (async () => ({ width: 100, height: 100, close: () => {} })) as typeof createImageBitmap;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => {} }), toBlob: (callback: (blob: Blob) => void) => callback(new Blob([new Uint8Array(200)])) }) } as unknown as Document;
  const original = new File([new Uint8Array(100)], "photo.jpg", { type: "image/jpeg" });
  try {
    assert.equal(await prepareMediaUploadFile(original, "image"), original);
    globalThis.createImageBitmap = undefined as unknown as typeof createImageBitmap;
    assert.equal(await prepareMediaUploadFile(original, "image"), original);
  } finally {
    globalThis.createImageBitmap = priorBitmap;
    globalThis.document = priorDocument;
  }
});

test("admin upload sends the prepared file and uses its extension for the Blob pathname", () => {
  const source = readFileSync(new URL("../components/admin/media-picker.tsx", import.meta.url), "utf8");
  assert.match(source, /uploadFile = await prepareMediaUploadFile\(file, kind\)/);
  assert.match(source, /compressVideoFile\(file/);
  assert.match(source, /const safeName = uploadFile\.name/);
  assert.match(source, /body:\s*JSON\.stringify\(\{\s*pathname,\s*contentType,\s*size:\s*uploadFile\.size\s*\}\)/);
  assert.match(source, /await putFileWithProgress\(\s*signed\.uploadUrl,\s*uploadFile,/);
});
