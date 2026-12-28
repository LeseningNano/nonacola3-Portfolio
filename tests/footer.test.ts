import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Footer } from "../components/footer";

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

  const works = renderToStaticMarkup(createElement(Footer, { width: "works" }));
  assert.ok(works.includes("portfolio-works-frame"));
  assert.ok(home.includes("px-[var(--ui-page-gutter)] lg:px-16"));
  assert.ok(!works.includes("page-cap"));
});
