import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVE_HOME_EVENT,
  resolveActiveHomeEvent,
  resolveHomeEventHref,
  type HomeEventConfig,
} from "../lib/home-event";

test("ACTIVE_HOME_EVENT defaults to null", () => {
  assert.equal(ACTIVE_HOME_EVENT, null);
  assert.equal(resolveActiveHomeEvent(null), null);
});

test("resolveHomeEventHref allows internal / paths and https URLs only", () => {
  assert.deepEqual(resolveHomeEventHref("/works/abc"), { href: "/works/abc", external: false });
  assert.deepEqual(resolveHomeEventHref("https://www.bilibili.com/video/BV1xx"), {
    href: "https://www.bilibili.com/video/BV1xx",
    external: true,
  });
  assert.equal(resolveHomeEventHref("//evil.example/path"), null);
  assert.equal(resolveHomeEventHref("/\\evil.example/path"), null);
  assert.equal(resolveHomeEventHref("/\\/evil.example"), null);
  assert.equal(resolveHomeEventHref("javascript:alert(1)"), null);
  assert.equal(resolveHomeEventHref("http://insecure.example"), null);
  assert.equal(resolveHomeEventHref("   "), null);
});

test("resolveActiveHomeEvent normalizes valid config and sanitizes invalid colors, coBrand, and media", () => {
  const valid: HomeEventConfig = {
    id: "ep01",
    railLabel: " NEW DROP // EP.01 ",
    accent: "#ff4655",
    accentForeground: "#ffffff",
    coBrand: { type: "image", src: "/events/ep01-logo.png", alt: "Afterglow", width: 320, height: 96 },
    cta: { label: "WATCH NEW · 《AFTERGLOW》", href: "/works/w1" },
    featuredWorkId: "w1",
    heroVideoUrl: "  ",
    heroPosterUrl: "/events/ep01-poster.webp",
  };
  const resolved = resolveActiveHomeEvent(valid);
  assert.deepEqual(resolved, {
    id: "ep01",
    railLabel: "NEW DROP // EP.01",
    accent: "#ff4655",
    accentForeground: "#ffffff",
    coBrand: { type: "image", src: "/events/ep01-logo.png", alt: "Afterglow", width: 320, height: 96 },
    cta: { label: "WATCH NEW · 《AFTERGLOW》", href: "/works/w1", external: false },
    featuredWorkId: "w1",
    heroVideoUrl: null,
    heroPosterUrl: "/events/ep01-poster.webp",
  });

  const malformed: HomeEventConfig = {
    id: "bad",
    railLabel: "",
    accent: "red; background:url(x)",
    accentForeground: "not-hex",
    coBrand: { type: "text", kicker: "  ", title: "   " },
    cta: { label: "Bad", href: "javascript:void(0)" },
  };
  const safe = resolveActiveHomeEvent(malformed);
  assert.equal(safe?.accent, "#ffffff");
  assert.equal(safe?.accentForeground, "#0a0a0a");
  assert.equal(safe?.railLabel, "FEATURED");
  assert.equal(safe?.coBrand, null);
  assert.equal(safe?.cta, null);

  const badImg = resolveActiveHomeEvent({
    ...valid,
    coBrand: { type: "image", src: " ", alt: "x", width: 0, height: 50 },
  });
  assert.equal(badImg?.coBrand, null);

  const badMedia = resolveActiveHomeEvent({
    ...valid,
    heroVideoUrl: "javascript:alert(1)",
    heroPosterUrl: "http://insecure.example/poster.webp",
  });
  assert.equal(badMedia?.heroVideoUrl, null);
  assert.equal(badMedia?.heroPosterUrl, null);
});
