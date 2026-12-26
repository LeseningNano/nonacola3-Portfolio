import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AdminConfirmDeleteButton,
  AdminCopyButton,
  AdminMotionProvider,
  AdminRollingNumber,
} from "../components/admin/admin-motion";
import { parseAdminRoute } from "../lib/admin-navigation";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

test("AdminMotionProvider respects OS reduced motion and SSR primitives render cleanly", () => {
  const source = read("components/admin/admin-motion.tsx");
  assert.match(source, /reducedMotion="user"/);

  const markup = renderToStaticMarkup(
    createElement(
      AdminMotionProvider,
      null,
      createElement(AdminRollingNumber, { value: 21 }),
      createElement(AdminCopyButton, { value: "https://example.com/a.webp" }),
    ),
  );
  assert.match(markup, /tabular-nums/);
  assert.match(markup, />21</);
  assert.match(markup, />复制</);
});

test("AdminConfirmDeleteButton and redesigned workspaces ban window.confirm and popLayout", () => {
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
    "components/admin/works-workspace.tsx",
    "components/admin/news-workspace.tsx",
  ]) {
    const source = read(file);
    assert.doesNotMatch(source, /window\.confirm/, `${file} should use inline confirmation instead of window.confirm`);
    assert.doesNotMatch(source, /mode="popLayout"/, `${file} must not use popLayout inside CSS grids/lists`);
    assert.match(source, /layout="position"/, `${file} should use position-only FLIP layout animations`);
  }
});

test("parseAdminRoute resolves canonical SPA workbench routes and legacy aliases", () => {
  assert.deepEqual(parseAdminRoute("/dashboard/works"), { section: "works", view: "list", reorder: false });
  assert.deepEqual(parseAdminRoute("/dashboard/works", "?reorder=1"), { section: "works", view: "list", reorder: true });
  assert.deepEqual(parseAdminRoute("/dashboard/works/order"), { section: "works", view: "list", reorder: true });
  assert.deepEqual(parseAdminRoute("/dashboard/works/new"), { section: "works", view: "create" });
  assert.deepEqual(parseAdminRoute("/dashboard/works/w1/edit"), { section: "works", view: "edit", id: "w1" });
  assert.deepEqual(parseAdminRoute("/dashboard/news"), { section: "news", view: "list" });
  assert.deepEqual(parseAdminRoute("/dashboard/news/new", "?type=article"), { section: "news", view: "create", kind: "article" });
  assert.deepEqual(parseAdminRoute("/dashboard/news/new", "?type=short"), { section: "news", view: "create", kind: "short" });
  assert.deepEqual(parseAdminRoute("/dashboard/news/p1/edit"), { section: "news", view: "edit", id: "p1" });
  assert.deepEqual(parseAdminRoute("/dashboard/home"), { section: "home" });
  assert.deepEqual(parseAdminRoute("/dashboard/settings"), { section: "home" });
  assert.deepEqual(parseAdminRoute("/dashboard/media"), { section: "media" });
});

test("AdminWorkbenchShell uses unified 90rem canvas, dual theme toggle, and 0ms SPA viewport transitions", () => {
  const shell = read("components/admin/admin-shell.tsx");
  assert.match(shell, /AdminMotionProvider/);
  assert.match(shell, /AdminWorkbenchProvider/);
  assert.match(shell, /data-admin-theme=\{theme\}/);
  assert.match(shell, /toggleTheme/);
  assert.ok(shell.includes("max-w-[var(--ui-workbench-max)]"));
  assert.match(read("app/globals.css"), /--ui-workbench-max:\s*90rem;/);
  assert.match(shell, /layoutId=\{`admin-nav-active-\$\{scope\}`\}/);
  assert.match(shell, /放弃未保存的更改/);

  const filters = read("components/admin/admin-filter-group.tsx");
  assert.match(filters, /useId\(\)/);
  assert.match(filters, /layoutId=\{`admin-filter-pill-\$\{groupId\}`\}/);
  assert.match(filters, /AdminRollingNumber/);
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
