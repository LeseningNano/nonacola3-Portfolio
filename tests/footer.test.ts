import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Footer } from "../components/footer";
import { AboutSection } from "../components/about-section";

test("footer offers a back-to-top button and no build credits", () => {
  const markup = renderToStaticMarkup(createElement(Footer));

  assert.match(markup, /<button[^>]*type="button"[^>]*>BACK TO TOP/);
  assert.ok(!markup.includes("Built with"));
  assert.ok(!markup.includes("Vercel"));
  assert.match(markup, /nonacola3\. All rights reserved\./);
});

test("footer never repeats social links; each page lists them in its own contact area", () => {
  for (const width of ["home", "works"] as const) {
    const markup = renderToStaticMarkup(createElement(Footer, { width }));
    assert.ok(!markup.includes("Bilibili"), width);
    assert.match(markup, /BACK TO TOP/);
  }
});

test("footer width follows the page it sits on", () => {
  const home = renderToStaticMarkup(createElement(Footer));
  assert.match(home, /class="page-cap /);

  // /works 正文：mx-auto max-w-[1200px] px-5 sm:px-8 md:px-12
  const works = renderToStaticMarkup(createElement(Footer, { width: "works" }));
  assert.match(works, /mx-auto max-w-\[1200px\] px-5 sm:px-8 md:px-12/);
  assert.ok(!works.includes("page-cap"));
});

test("about bio is vertically centred against the avatar on desktop", () => {
  const markup = renderToStaticMarkup(createElement(AboutSection));
  assert.match(markup, /class="flex flex-1 flex-col gap-6 md:flex-row md:items-center md:gap-12"/);
});

test("about contact column is vertically centred and sized up on desktop", () => {
  const markup = renderToStaticMarkup(createElement(AboutSection));
  assert.match(markup, /class="mt-10 flex flex-col md:flex-row md:items-center gap-10 md:gap-16"/);
  assert.match(markup, /class="text-xl md:text-2xl[^"]*"[^>]*>[^<]*@/);
  assert.match(markup, /class="px-5 py-2\.5 [^"]*text-sm md:text-base"[^>]*>Bilibili/);
});

test("about bio shows nonacola3 with hover slide-in alias and concise status line", () => {
  const markup = renderToStaticMarkup(createElement(AboutSection));
  assert.match(markup, /class="about-alias-trigger[^"]*"[^>]*>nonacola3<\/span>/);
  assert.match(markup, /class="about-alias-mask"[^>]*><span class="about-alias-text[^"]*">a\.k\.a\. ナノナ<\/span><\/span>/);
  assert.match(markup, />自我迭代中</);
  assert.ok(!markup.includes("进厂打工"));

  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.about-alias-mask\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /\.about-alias-text\s*\{[^}]*translateX\(-100%\)/);
  assert.match(css, /\.about-alias-trigger:hover\s*~\s*\.about-alias-mask \.about-alias-text/);
});
