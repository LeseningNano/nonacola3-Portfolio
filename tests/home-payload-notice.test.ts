import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServerNotice, SiteNoticeMessage } from "../components/server-notice";
import { ShowreelModal } from "../components/showreel-modal";
import { ShowreelFeature } from "../components/works-index/showreel-feature";
import { WorksLanguageProvider } from "../components/works-index/works-language-provider";

test("home and works send only summary data to client components", () => {
  const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const works = readFileSync(new URL("../app/works/page.tsx", import.meta.url), "utf8");
  assert.match(home, /const worksCount = videos\.length;/);
  assert.match(home, /const latestWorks = buildHudLatestWorks\(videos\);/);
  assert.match(home, /posts\.slice\(0, HOME_HUD_NEWS_LIMIT\)/);
  assert.match(home, /body:\s*post\.title === null \? post\.body : ""/);
  assert.match(works, /description: null/);
});

test("disabled or empty notices render nothing and active notices anchor flush to top-0", () => {
  assert.equal(renderToStaticMarkup(createElement(ServerNotice, { notice: null })), "");
  assert.equal(renderToStaticMarkup(createElement(ServerNotice, { notice: { enabled: false, text: "Hi", href: "" } })), "");
  assert.equal(renderToStaticMarkup(createElement(ServerNotice, { notice: { enabled: true, text: " ", href: "" } })), "");
  const source = readFileSync(new URL("../components/server-notice.tsx", import.meta.url), "utf8");
  assert.match(source, /fixed top-0 left-0 right-0/);
  assert.doesNotMatch(source, /fixed top-16/);
});

test("notice message chooses internal, external, or plain text markup", () => {
  const notice = { enabled: true, text: "Scheduled maintenance", href: "" };
  const plain = renderToStaticMarkup(createElement(SiteNoticeMessage, { notice }));
  assert.doesNotMatch(plain, /<a\b/);
  assert.match(plain, /Scheduled maintenance/);
  assert.doesNotMatch(plain, /\bunderline\b/);
  assert.match(plain, /wrap-anywhere/);
  const internal = renderToStaticMarkup(createElement(SiteNoticeMessage, { notice: { ...notice, href: "/news/update" } }));
  assert.match(internal, /href="\/news\/update"/);
  assert.match(internal, /<a[^>]*min-h-11[^>]*\bunderline\b/);
  assert.doesNotMatch(internal, /target="_blank"/);
  const external = renderToStaticMarkup(createElement(SiteNoticeMessage, { notice: { ...notice, href: "https://example.com" } }));
  assert.match(external, /target="_blank"/);
  assert.match(external, /<a[^>]*min-h-11[^>]*\bunderline\b/);
  assert.match(external, /rel="noopener noreferrer"/);
});

test("showreel modal renders preloaded video immediately", () => {
  const markup = renderToStaticMarkup(createElement(ShowreelModal, { onClose: () => {}, initialShowreel: { showreelUrl: "https://example.com/reel.mp4", videoType: "upload" } }));
  assert.match(markup, /https:\/\/example.com\/reel.mp4/);
  assert.doesNotMatch(markup, /animate-spin/);
});

test("works showreel uses the configured duration and poster", () => {
  const markup = renderToStaticMarkup(createElement(WorksLanguageProvider, null,
    createElement(ShowreelFeature, { showreelUrl: "https://example.com/reel", videoType: "url", posterUrl: "/custom.webp", duration: "02:34" })));
  assert.match(markup, /custom.webp/);
  assert.match(markup, /02:34/);
  const withoutDuration = renderToStaticMarkup(createElement(WorksLanguageProvider, null,
    createElement(ShowreelFeature, { showreelUrl: "https://example.com/reel", videoType: "url" })));
  assert.doesNotMatch(withoutDuration, /01:03/);
});
