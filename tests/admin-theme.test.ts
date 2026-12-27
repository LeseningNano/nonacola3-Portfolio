import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("admin palette defines dark and light dual themes with utility mappings", () => {
  for (const [name, value] of [
    ["canvas", "#09090b"], ["panel", "#111114"], ["raised", "#18181c"], ["selected", "#232329"],
    ["line", "#232329"], ["line-strong", "#32323b"], ["fg", "#f4f4f5"], ["fg-2", "#a1a1aa"],
    ["fg-3", "#90909b"], ["accent", "#ff5a1f"], ["accent-fg", "#09090b"], ["accent-text", "#ff8a5c"],
    ["success", "#34d399"], ["success-text", "#4ade80"], ["danger", "#f43f5e"], ["danger-fg", "#09090b"],
  ]) {
    assert.match(css, new RegExp(`--admin-${name}:\\s*${value};`), name);
    assert.match(css, new RegExp(`--color-admin-${name}:\\s*var\\(--admin-${name}\\);`), `${name} utility`);
  }
  assert.match(css, /\[data-admin-theme="light"\]/);
  assert.match(css, /--admin-canvas:\s*#f4f4f6;/);
  assert.match(css, /--font-pixel:\s*var\(--font-bitcount\)/);
  assert.match(css, /--font-admin-mono:\s*var\(--font-jetbrains-mono\)/);
});

test("shadcn overrides only apply while an admin surface is mounted", () => {
  const scoped = css.match(/:root:has\(\[data-admin-theme\]\)\s*\{([^}]+)\}/)?.[1] ?? "";
  for (const variable of ["--primary", "--primary-foreground", "--border", "--input", "--ring", "--popover", "--muted-foreground", "--destructive"]) {
    assert.match(scoped, new RegExp(`${variable}:`), variable);
  }
  assert.match(scoped, /--primary:\s*var\(--admin-accent\);/);
  const dark = css.match(/\.dark\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.doesNotMatch(dark, /ff5a1f/);
});

test("the admin mono font is declared without preloading on public pages", () => {
  assert.match(layout, /JetBrains_Mono\(/);
  assert.match(layout, /variable:\s*"--font-jetbrains-mono"/);
  assert.match(layout, /preload:\s*false/);
  assert.match(layout, /\$\{jetbrainsMono\.variable\}/);
});

test("the admin mono stack falls back to a CJK sans before the generic monospace", () => {
  const stack = css.match(/--font-admin-mono:([^;]+);/)?.[1] ?? "";
  assert.ok(stack.indexOf("Microsoft YaHei") > 0 && stack.indexOf("Microsoft YaHei") < stack.lastIndexOf("monospace"), stack);
  assert.ok(stack.indexOf("PingFang SC") > 0 && stack.indexOf("PingFang SC") < stack.lastIndexOf("monospace"), stack);
});
