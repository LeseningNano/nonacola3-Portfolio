import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("news archive loads published posts into the complete shared timeline", () => {
  const page = read("app/news/page.tsx");
  assert.match(page, /getPublishedPosts\(\)/);
  assert.match(page, /<NewsTimeline posts=\{posts\} limit=\{Infinity\} from="news" \/>/);
  assert.match(page, /<SmoothScrollContainer/);
  assert.match(page, /<Footer \/>/);
  assert.match(page, /<ScrollMemory page="news" \/>/);
  assert.match(page, /export const dynamic = "force-static"/);
  assert.match(page, /export const revalidate = 86400/);
});

test("news archive provides sharing metadata and a sitemap entry", () => {
  const page = read("app/news/page.tsx");
  assert.match(page, /title: "News"/);
  assert.match(page, /openGraph:/);
  assert.match(page, /twitter:/);
  assert.match(read("app/sitemap.ts"), /url: `\$\{SITE_URL\}\/news`/);
});
