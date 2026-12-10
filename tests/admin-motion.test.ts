import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AdminConfirmDeleteButton,
  AdminMotionProvider,
  AdminRollingNumber,
} from "../components/admin/admin-motion";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

test("AdminMotionProvider respects OS reduced motion and AdminRollingNumber renders SSR digits", () => {
  const source = read("components/admin/admin-motion.tsx");
  assert.match(source, /reducedMotion="user"/);

  const markup = renderToStaticMarkup(
    createElement(AdminMotionProvider, null, createElement(AdminRollingNumber, { value: 21 })),
  );
  assert.match(markup, /tabular-nums/);
  assert.match(markup, />21</);
});

test("AdminConfirmDeleteButton renders accessible idle control without blocking window.confirm", () => {
  const markup = renderToStaticMarkup(
    createElement(AdminConfirmDeleteButton, {
      ariaLabel: "删除 uploads/test.webp",
      onConfirm: () => {},
    }),
  );
  assert.match(markup, /aria-label="删除 uploads\/test\.webp"/);
  assert.match(markup, />删除</);

  for (const file of [
    "components/admin/media-library.tsx",
    "components/admin/works-list.tsx",
    "components/admin/news-list.tsx",
  ]) {
    const source = read(file);
    assert.doesNotMatch(source, /window\.confirm/, `${file} should use inline confirmation instead of window.confirm`);
    assert.doesNotMatch(source, /mode="popLayout"/, `${file} must not use popLayout inside CSS grids/lists`);
    assert.match(source, /layout="position"/, `${file} should use position-only FLIP layout animations`);
  }
});

test("Admin navigation uses optimistic spring indicators, hover prefetch, progress line, and page transitions", () => {
  const shell = read("components/admin/admin-shell.tsx");
  assert.match(shell, /AdminMotionProvider/);
  assert.match(shell, /layoutId=\{`admin-nav-active-\$\{scope\}`\}/);
  assert.match(shell, /router\.prefetch\(item\.href\)/);
  assert.match(shell, /optimisticItem/);
  assert.match(shell, /key="admin-nav-progress"/);
  assert.match(shell, /key=\{pathname\}/);

  const filters = read("components/admin/admin-filter-group.tsx");
  assert.match(filters, /useId\(\)/);
  assert.match(filters, /layoutId=\{`admin-filter-pill-\$\{groupId\}`\}/);
  assert.match(filters, /AdminRollingNumber/);
});

test("WorkOrderEditor animates row reordering and dirty bar with spring physics", () => {
  const source = read("components/admin/work-order-editor.tsx");
  assert.match(source, /motion\.li/);
  assert.match(source, /layoutId="work-order-insertion-line"/);
  assert.match(source, /key="order-dirty-bar"/);
});

test("motion package is strictly isolated to admin components and never imported by public routes or shared UI primitives", () => {
  const publicFiles = [
    "app/layout.tsx",
    "app/page.tsx",
    "components/toast.tsx",
    "components/ui/button.tsx",
    "components/ui/dialog.tsx",
    "components/ui/menu.tsx",
    "components/ui/switch.tsx",
    "components/home-hud/home-hud.tsx",
  ];
  for (const file of publicFiles) {
    assert.doesNotMatch(read(file), /from ["']motion/, `${file} must not import motion`);
  }
});
