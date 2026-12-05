import assert from "node:assert/strict";
import test from "node:test";
import { buildHudNewsItems, formatWorksCount } from "../lib/home-hud";
import type { PostItem } from "../lib/types";

const posts: PostItem[] = [
  {
    id: "article",
    title: "Release notes",
    body: "**Markdown** article body",
    tag: null,
    published: true,
    createdAt: "2026-12-05T12:00:00",
  },
  {
    id: "short",
    title: null,
    body: "A short update",
    tag: null,
    published: true,
    createdAt: "2026-12-04T12:00:00",
  },
  {
    id: "older",
    title: null,
    body: "An older update",
    tag: null,
    published: true,
    createdAt: "2026-12-03T12:00:00",
  },
];

test("HUD work count clamps invalid values, floors fractions, and pads to two digits", () => {
  const cases: [number, string][] = [
    [0, "00"],
    [7, "07"],
    [7.9, "07"],
    [12, "12"],
    [123, "123"],
    [-3, "00"],
    [NaN, "00"],
    [Infinity, "00"],
    [-Infinity, "00"],
  ];

  for (const [count, expected] of cases) {
    assert.equal(formatWorksCount(count), expected, String(count));
  }
});

test("HUD news shows two entries with dates, article titles and links, or short post text", () => {
  assert.deepEqual(buildHudNewsItems(posts), [
    { id: "article", kind: "article", date: "12.05", text: "Release notes", href: "/news/article" },
    { id: "short", kind: "short", date: "12.04", text: "A short update", href: null },
  ]);
});

test("HUD news accepts an explicit limit", () => {
  assert.deepEqual(buildHudNewsItems(posts, 3).map(({ id }) => id), ["article", "short", "older"]);
  assert.deepEqual(buildHudNewsItems(posts, 0), []);
});
