import { chromium } from "playwright-core";
import { checkDesign } from "./design-checks.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { join } from "node:path";

const args = process.argv.slice(2);
const admin = args.includes("--admin");
const flows = args.includes("--flows");
const paths = args.filter(arg => arg !== "--admin" && arg !== "--flows");
if (flows && (!admin || paths.length)) throw Error("Use --admin --flows without page paths");
if (!paths.length && !flows) paths.push("/login");
const port = Number(process.env.UI_PORT || 3216);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid UI_PORT");
const origin = "http://127.0.0.1:" + port;
for (const path of paths) {
  if (!/^\/(?!\/)/.test(path) || new URL(path, origin).origin !== origin || path.includes("#")) {
    throw Error("Use local paths like /works");
  }
  if (path.startsWith("/dashboard") && !admin) throw Error("Dashboard requires --admin");
}
const dir = join(".ui-review", new Date().toISOString().replace(/[:.]/g, "-"));
await mkdir(dir, { recursive: true });
console.log(dir);
const results = [];
const browser = await chromium.launch({ channel: process.env.UI_BROWSER || "chrome" });
async function createContext(hasTouch) {
  const ctx = await browser.newContext({ reducedMotion: "reduce", locale: "zh-CN", hasTouch, serviceWorkers: "block" });
  ctx.setDefaultTimeout(15000);
  ctx.setDefaultNavigationTimeout(120000);
  return ctx;
}
const context = await createContext(flows);
const homeTouchContext = paths.includes("/") ? await createContext(true) : null;

async function login() {
  const page = await context.newPage();
  const env = parseEnv(await readFile(".env", "utf8").catch(() => ""));
  const username = process.env.ADMIN_USERNAME || env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD;
  if (!username || !password) throw Error("Missing local admin credentials");
  await page.route("**/*", route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.goto(origin + "/login");
  if (page.url() !== origin + "/login") throw Error("Unexpected login origin");
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.waitForURL(url => url.origin === origin && /^\/dashboard(\/|$)/.test(url.pathname),
    { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.close();
}

// Measure visible controls without recording user content or form values.
function inspectLayout() {
  const failures = [], review = [];
  const contrast = {};
  function checkPair(label, foreground, background) {
    function luminance(hex) {
      if (/^#[\da-f]{3}$/i.test(hex)) hex = hex.replace(/[\da-f]/gi, "$&$&");
      if (!/^#[\da-f]{6}$/i.test(hex)) throw Error("Expected opaque hex for " + label);
      const [r, g, b] = hex.slice(1).match(/../g).map(value => {
        const s = parseInt(value, 16) / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const a = luminance(foreground), b = luminance(background);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    contrast[label] = Number(ratio.toFixed(2));
    if (ratio < 4.5) failures.push(label + " contrast " + contrast[label]);
  }
  const adminRoot = document.querySelector("[data-admin-theme]");
  if (adminRoot) {
    const style = getComputedStyle(adminRoot);
    const color = token => style.getPropertyValue("--admin-" + token).trim();
    checkPair("primary", color("accent-fg"), color("accent"));
    checkPair("delete", color("danger-fg"), color("danger"));
    for (const token of ["fg-3", "accent-text", "success-text", "danger"]) {
      checkPair(token, color(token), color("panel"));
    }
  }
  const root = document.documentElement;
  const width = root.clientWidth;
  if (root.scrollWidth > width + 1) failures.push("page overflow +" + (root.scrollWidth - width));
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const main = document.querySelector("main");
  if (!main || !visible(main) || !main.innerText.trim()) failures.push("missing main content");
  const controls = [...document.querySelectorAll("a[href],button,input,textarea,select,[role=switch],[role=button]")];
  const boxes = [];
  for (const [i, el] of controls.entries()) {
    if (!visible(el) || el.closest("[inert],[aria-hidden=true]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight) continue;
    const id = el.tagName + "[" + i + "]";
    if (r.left < -1 || r.right > width + 1) {
      // The works reel intentionally extends past the visible portion of its own scrollport.
      const track = el.closest(".snap-x");
      if (!track || getComputedStyle(track).overflowX !== "auto" || track.scrollWidth <= track.clientWidth
        || track.getBoundingClientRect().right > width + 1 || track.getBoundingClientRect().left < -1) {
        review.push(id + " outside viewport");
      }
    }
    if (Math.min(r.width, r.height) < 24) review.push(id + " small target");
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) review.push(id + " check clipping");
    for (const prev of boxes) {
      if (prev.el.parentElement !== el.parentElement) continue;
      const x = Math.min(r.right, prev.r.right) - Math.max(r.left, prev.r.left);
      const y = Math.min(r.bottom, prev.r.bottom) - Math.max(r.top, prev.r.top);
      if (x > 2 && y > 2) review.push(id + " overlaps " + prev.id);
    }
    boxes.push({ el, r, id });
  }
  const zones = [...document.querySelectorAll("[data-hud-zone]")].map(el => el.getBoundingClientRect());
  if (zones.length === 2 && zones[0].right > zones[1].left + 1 && zones[0].bottom > zones[1].top + 1) {
    failures.push("HUD panels overlap");
  }
  const stage = document.querySelector("[data-stage-hud]");
  if (stage && visible(stage)) {
    const bounds = stage.getBoundingClientRect();
    const [brand, news] = stage.children;
    const buttons = [...brand.querySelectorAll("span")].map(el => el.getBoundingClientRect());
    if (buttons.some(r => r.right > bounds.right + 1 || Math.abs(r.height - buttons[0].height) > 1)) {
      failures.push("preview action alignment");
    }
    if (visible(news) && (news.getBoundingClientRect().right > bounds.right + 1
      || news.getBoundingClientRect().left < brand.getBoundingClientRect().right)) {
      failures.push("preview news overflow");
    }
  }
  for (const toolbar of document.querySelectorAll("[data-markdown-editor] > [role=group][aria-label='Markdown 工具栏']")) {
    const rows = new Set([...toolbar.querySelectorAll("button")].map(el => Math.round(el.getBoundingClientRect().top)));
    if (rows.size > 2 || toolbar.scrollWidth > toolbar.clientWidth + 1) failures.push("Markdown toolbar overflow");
  }
  if (location.pathname === "/login") {
    const fields = [...document.querySelectorAll("main input, main button[type=submit]")].map(el => el.getBoundingClientRect());
    if (fields.length !== 3 || fields.some(r => Math.abs(r.left - fields[0].left) > 1 || Math.abs(r.right - fields[0].right) > 1)) {
      failures.push("login field alignment");
    }
    if (fields.some(r => r.height < (width < 768 ? 44 : 36))) failures.push("login control height");
  }
  return { failures, review, controls: boxes.length, pageWidth: root.scrollWidth, contrast };
}

async function checkVisibleImages(page, errors) {
  const missing = await page.evaluate(async () => {
    const images = [...document.images].filter(img => {
      const r = img.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
        && img.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    });
    await Promise.race([
      Promise.allSettled(images.map(img => img.decode())),
      new Promise(resolve => setTimeout(resolve, 10000)),
    ]);
    // A failed cover switches to the play placeholder. Keep reporting the failed request.
    const failedCovers = [...document.querySelectorAll("[data-thumbnail-failed]")].filter(el => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    });
    return images.filter(img => img.isConnected && (!img.complete || !img.naturalWidth)).length + failedCovers.length;
  });
  if (missing) errors.push("visible images unavailable: " + missing);
}

async function checkLightbox(page, report, tag) {
  const trigger = page.locator("main .article-prose figure button:not(a *)").first();
  if (!await trigger.count()) return;
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await checkVisibleImages(page, report.failures);
  const issue = await dialog.evaluate(el => {
    const close = el.querySelector("button").getBoundingClientRect();
    const image = el.querySelector("img").getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) return "image preview overflow";
    if (image.top < close.bottom && image.right > close.left) return "image under close button";
    if (!el.contains(document.activeElement)) return "no focus in image preview";
  });
  if (issue) report.failures.push(issue);
  report.lightboxPng = tag + "-image.png";
  await page.screenshot({ path: join(dir, report.lightboxPng), animations: "disabled" });
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  if (!await trigger.evaluate(el => document.activeElement === el)) report.failures.push("image focus not restored");
}

async function capture(path, width, height, theme, index) {
  const touchHome = path === "/" && (width === 390 || height === 390);
  const page = await (touchHome ? homeTouchContext : context).newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.name));
  let inventoryRequests = 0;
  if (path === "/dashboard/media") {
    page.on("request", request => {
      if (request.url() === origin + "/api/blob-usage") inventoryRequests++;
    });
  }
  const tag = [index, path.split("?")[0].replace(/\W+/g, "-").slice(1) || "home", theme, width].join("-");
  const report = { path, width, height, theme, failures: [], review: [] };
  try {
    await page.setViewportSize({ width, height });
    if (theme !== "default") {
      await page.addInitScript(value => localStorage.setItem("nonacola3-admin-theme", value), theme);
    }
    if (path === "/dashboard/home" && width === 1440 && theme === "dark") {
      // Exercise a warm video cache with a slow JS bundle on one of the six passes.
      let stage;
      await page.route(/\/_next\/static\/.*\.js(?:\?.*)?$/, async route => {
        stage ??= page.waitForFunction(() => {
          const video = document.querySelector("main video[loop]");
          return video ? video.readyState >= 2 || Boolean(video.error) : Boolean(document.querySelector("main"));
        }, null, { timeout: 5000 }).catch(() => null);
        await stage;
        await route.continue();
      });
    }
    const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    if (!response?.ok()) throw Error("HTTP " + response?.status());
    if (page.url() !== new URL(path, origin).href) throw Error("Unexpected redirect");
    await page.locator("main").first().waitFor({ state: "visible" });
    if (new URL(page.url()).pathname === "/works") {
      await page.waitForFunction(() => {
        const toggle = document.querySelector("[data-works-language-toggle] [role=group]");
        return toggle && getComputedStyle(toggle).opacity === "1";
      });
    }
    if (theme !== "default") await page.locator('[data-admin-theme="' + theme + '"]').first().waitFor();
    if (path.startsWith("/dashboard")) {
      // Wait for the workbench to register its history handlers and finish showing
      // the requested view, including query-driven editors and sorting mode.
      await page.waitForFunction(() => {
        const view = document.querySelector("[data-workspace-view]");
        return Number.isInteger(history.state?.adminIndex) && view && getComputedStyle(view).opacity === "1";
      }, null, { timeout: 15000 });
      const url = new URL(path, origin);
      if (url.pathname === "/dashboard/news/new") {
        await page.locator(url.searchParams.get("type") === "article" ? "#article-title" : "#short-post-body").waitFor();
      }
      if (url.pathname === "/dashboard/works" && url.searchParams.get("reorder") === "1") {
        await page.getByRole("button", { name: "退出排序", exact: true }).waitFor();
      }
    }
    if (path === "/dashboard/home" && await page.locator("main video[loop]").count()) {
      const ready = await page.waitForFunction(() => {
        const video = document.querySelector("main video[loop]");
        return video?.error || (video?.readyState >= 2 && !video.seeking);
      }, null, { timeout: 20000 }).then(() => true, () => false);
      if (!ready) errors.push("stage video timed out");
      else if (await page.locator("main video[loop]").evaluate(video => Boolean(video.error))) errors.push("stage video failed");
      else {
        const timeline = page.getByRole("slider", { name: "拖动预览视频进度以选择截帧画面" });
        const capture = page.getByRole("button", { name: "截取当前帧为底图", exact: true });
        await page.waitForFunction(() => {
          const video = document.querySelector("main video[loop]");
          const range = document.querySelector("main input[type=range]");
          return range && !range.disabled && Number(range.max) === video.duration;
        }, null, { timeout: 3000 }).catch(() => errors.push("stage duration out of sync"));
        if (!await timeline.isEnabled() || !await capture.isEnabled()) errors.push("stage controls disabled after loading");
      }
    }
    if (path === "/dashboard/media") {
      await page.locator("#media-search").waitFor();
      await page.getByRole("status", { name: "正在加载媒体库" }).waitFor({ state: "hidden", timeout: 30000 });
      if (await page.locator("main [role=alert]").count()) errors.push("media inventory unavailable");
    }
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(900);
    await checkVisibleImages(page, errors);
    await page.locator("nextjs-portal [data-nextjs-toast], nextjs-portal [data-next-badge-root]").evaluateAll(badges => {
      for (const badge of badges) badge.style.visibility = "hidden";
    });
    if (await page.locator("nextjs-portal [data-nextjs-dialog-overlay]").count()) {
      errors.push("Next.js error overlay");
    }
    Object.assign(report, await page.evaluate(inspectLayout));
    report.failures.push(...await page.evaluate(checkDesign));
    report.png = tag + ".png";
    await page.screenshot({ path: join(dir, report.png), animations: "disabled", caret: "initial" });
    if (touchHome) {
      const info = page.locator('button[aria-controls="hud-info-panel"]');
      await info.tap();
      await page.locator('#hud-info-panel[aria-hidden="false"]').waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
      report.failures.push(...await page.evaluate(checkDesign));
      await checkVisibleImages(page, report.failures);
      report.drawerPng = tag + "-info.png";
      await page.screenshot({ path: join(dir, report.drawerPng), animations: "disabled" });
      await page.keyboard.press("Escape");
      await page.locator('#hud-info-panel[aria-hidden="true"]').waitFor({ state: "attached" });
      if (!await info.evaluate(el => document.activeElement === el)) report.failures.push("HUD focus not restored");
    }
    if (/^\/(works|news)\//.test(path)) await checkLightbox(page, report, tag);
    if (path === "/login") {
      await page.locator("#username").focus();
      for (const selector of ["#password", "button[type=submit]"]) {
        await page.keyboard.press("Tab");
        if (!await page.locator(selector).evaluate(el => el.matches(":focus-visible"))) {
          report.failures.push("keyboard focus " + selector);
        }
      }
    }
  } catch (error) {
    report.failures.push(error.message.split("\n")[0]);
  } finally {
    if (inventoryRequests > 1) errors.push("media inventory requested " + inventoryRequests + " times without interaction");
    report.failures.push(...errors);
    results.push(report);
    console.log(tag, report.failures.length ? report.failures : "OK", "review:", report.review.length);
    await page.close();
  }
}

try {
  if (admin) await login();
  if (flows) {
    const { runAdminFlows } = await import("./admin-flows.mjs");
    await runAdminFlows(context, origin, results);
  }
  for (const [i, path] of paths.entries()) {
    for (const theme of path.startsWith("/dashboard") ? ["dark", "light"] : ["default"]) {
      const sizes = [[1440,900], [820,1180], [390,844]];
      if (path === "/") sizes.push([844,390]);
      for (const [width, height] of sizes) {
        await capture(path, width, height, theme, i);
      }
    }
  }
} finally {
  await browser.close();
  await writeFile(join(dir, "report.json"), JSON.stringify(results, null, 2));
}
if (results.some(result => result.failures.length)) process.exitCode = 1;
