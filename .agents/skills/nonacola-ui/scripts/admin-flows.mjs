import assert from "node:assert/strict";

// Called after normal authentication, in an isolated browser context. Only GET
// and HEAD may leave the context. This suite never uses a live mutation endpoint.
export async function runAdminFlows(context, origin, results) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const writes = [];
  const visibilityChanges = [];
  let storedPost = {};
  let deleteRequests = 0;
  const errors = [];
  let rejectSave = false;
  let responseMode = "normal";
  let rejectInventory = false;
  let rejectPreview = false;
  let inventoryRequests = 0;
  const noticeWrites = [];
  let otherText;
  const media = ["one.png", "two.png", "three.mp4"].map((name) => ({
    pathname: "uploads/" + name, url: origin + "/fixtures/" + name,
    size: 1024, sizeMB: "0.01", references: [],
  }));
  const createdAt = "2026-01-01T00:00:00Z";
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (["GET", "HEAD"].includes(request.method())) {
      if (url.origin === origin && url.pathname === "/api/blob-usage") {
        inventoryRequests++;
        if (rejectInventory) return route.fulfill({ status: 503, json: { error: "测试刷新失败" } });
        return route.fulfill({ json: { files: media, count: media.length, totalSize: 3072, totalSizeMB: "0.01" } });
      }
      if (url.origin === origin && url.pathname.startsWith("/fixtures/")) {
        if (rejectPreview && url.pathname === "/fixtures/one.png") return route.fulfill({ status: 404 });
        return route.fulfill({ contentType: "image/png", body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDvTKwAAAABJRU5ErkJggg==", "base64",
        ) });
      }
      return route.continue();
    }
    if (url.origin === origin && url.pathname === "/api/notice" && request.method() === "PUT") {
      const { expected, ...draft } = request.postDataJSON();
      noticeWrites.push({ expected, draft });
      if (noticeWrites.length === 1) {
        return route.fulfill({ status: 409, json: {
          current: { ...expected, text: otherText, href: "/news?from=other" },
        } });
      }
      return route.fulfill({ json: { success: true, current: draft } });
    }
    if (url.origin !== origin || !["/api/posts", "/api/posts/flow-post", "/api/videos", "/api/videos/reorder"].includes(url.pathname)) {
      errors.push("unexpected write blocked");
      return route.abort();
    }
    if (url.pathname === "/api/posts/flow-post" && request.method() === "DELETE") {
      deleteRequests++;
      return deleteRequests === 1
        ? route.fulfill({ contentType: "text/html", body: "<html></html>" })
        : route.fulfill({ json: { success: true } });
    }
    const data = request.postDataJSON();
    if (url.pathname === "/api/posts/flow-post" && request.method() === "PATCH") {
      visibilityChanges.push(data);
      if (rejectSave) return route.fulfill({ status: 503, json: { error: "模拟状态切换失败" } });
      return route.fulfill({ json: {
        id: "flow-post", published: data.published, createdAt,
        title: "输入测试", body: "其他标签页更新的正文", tag: null,
      } });
    }
    if (responseMode === "incomplete") return route.fulfill({ json: { id: "partial" } });
    if (responseMode === "conflict") {
      assert.equal(data.expected.body, "更新后的正文");
      return route.fulfill({ status: 409, json: {
        current: { id: "flow-post", ...storedPost, createdAt, tag: "异地标签", body: "另一个页面保存的版本" },
      } });
    }
    writes.push({ path: url.pathname, published: data.published, fields: Object.keys(data).sort() });
    if (rejectSave) return route.fulfill({ status: 422, json: { error: "模拟保存失败" } });
    if (url.pathname === "/api/videos/reorder") {
      assert.equal(data.previous.length, data.items.length);
      return route.fulfill({ json: { success: true, items: data.items } });
    }
    if (url.pathname.startsWith("/api/posts")) storedPost = { ...storedPost, ...data };
    return route.fulfill({ json: {
      ...(url.pathname === "/api/videos" ? data : storedPost),
      id: url.pathname === "/api/videos" ? "flow-work" : "flow-post", createdAt, updatedAt: createdAt,
    } });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.name));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push("console error");
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const input = (id) => page.locator("#" + id);
  const ready = () => page.waitForFunction(() => Number.isInteger(history.state?.adminIndex));
  const goto = async (path) => {
    const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    assert.ok(response.ok() && page.url() === origin + path);
    await ready();
  };
  const viewport = (width, height) => page.setViewportSize({ width, height });
  const check = async (name, run) => {
    const entry = { name, failures: [] };
    results.push(entry);
    try {
      await run();
      assert.deepEqual(errors, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      console.log(name, "OK");
    } catch (error) {
      entry.failures.push(error.name, ...errors);
      throw error;
    }
  };

  try {
    await check("Short screens keep account actions reachable below navigation", async () => {
      await viewport(812, 375);
      await goto("/dashboard/home");
      for (const width of [812, 667]) {
        const mobile = width < 768;
        await viewport(width, 320);
        if (mobile) await button("打开管理员导航").tap();
        const pane = mobile ? page.getByRole("dialog") : page.locator("aside").first();
        const logout = pane.getByRole("button", { name: "退出登录" });
        await logout.scrollIntoViewIfNeeded();
        assert.ok(await logout.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }));
        const theme = pane.getByRole("button", { name: /切换到.*主题/ });
        const nav = await pane.getByRole("navigation").boundingBox();
        assert.ok((await theme.boundingBox()).y >= nav.y + nav.height);
        const before = await theme.getAttribute("aria-label");
        await theme.tap();
        assert.notEqual(await theme.getAttribute("aria-label"), before);
        await theme.tap();
        if (mobile) {
          await page.keyboard.press("Escape");
          await pane.waitFor({ state: "hidden" });
        }
      }
      await viewport(320, 640);
      await button("编辑地址（Hero 背景视频）").tap();
      await input("hero-video-url").fill("/fixtures/three.mp4");
      await button("撤销").waitFor();
      for (const el of [page.locator("main section h2").first(), page.getByRole("link", { name: "打开首页" }).locator("span")]) {
        assert.ok(await el.evaluate((node) => node.getBoundingClientRect().height <= parseFloat(getComputedStyle(node).lineHeight) + 1));
      }
      await button("撤销").tap();
      await button("撤销").waitFor({ state: "hidden" });
    });

    await check("Cancel Back, confirm Back and retain list context", async () => {
      await viewport(1280, 800);
      await goto("/dashboard/news");
      await input("news-search").fill("flow-query");
      await button("写文章").click();
      await input("article-title").fill("未保存");
      await page.goBack();
      await button("继续编辑").click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      assert.equal(await input("article-title").inputValue(), "未保存");
      await page.goBack();
      await button("放弃更改").click();
      await input("news-search").waitFor();
      assert.equal(await input("news-search").inputValue(), "flow-query");
      await page.goForward();
      await input("article-title").waitFor();
      assert.equal(await input("article-title").inputValue(), "");
    });

    await check("Validation, undo, failed publish and keyboard draft save", async () => {
      await button("发布").click();
      await input("article-title-error").waitFor();
      assert.equal(writes.length, 0);
      await input("article-title").fill("输入测试");
      const body = input("article-body");
      await body.fill("测试正文");
      await body.selectText();
      await body.press("Control+b");
      await page.locator('[aria-label="实时预览"] strong').waitFor();
      await button("预览").click();
      await button("编辑").click();
      await body.press("Control+z");
      assert.equal(await body.inputValue(), "测试正文");
      rejectSave = true;
      await button("发布").click();
      await page.getByText("保存失败", { exact: true }).first().waitFor();
      await button("保存草稿").waitFor();
      rejectSave = false;
      await body.press("Control+s");
      await page.waitForURL("**/dashboard/news/flow-post/edit");
      await page.locator('[data-workspace-view="news:edit:flow-post"]').waitFor();
      assert.deepEqual(writes.map((item) => item.published), [true, false]);
      await input("article-body").fill("更新后的正文");
      await button("发布").click();
      await button("保存更改").waitFor();
      assert.equal(writes.at(-1).path, "/api/posts/flow-post");
      assert.deepEqual(writes.at(-1).fields, ["body", "expected", "published"]);
    });

    await check("Incomplete receipts and concurrent edits never discard the local version", async () => {
      await viewport(390, 844);
      const body = input("article-body");
      await body.fill("保留我的输入");
      responseMode = "incomplete";
      await body.press("Control+s");
      await page.getByText(/未能确认保存结果/).first().waitFor();
      assert.equal(await body.inputValue(), "保留我的输入");
      responseMode = "conflict";
      await body.press("Control+s");
      const dialog = page.getByRole("dialog");
      await dialog.getByText("另一个页面保存的版本").waitFor();
      assert.ok(await button("应用选择").isDisabled());
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await body.inputValue(), "保留我的输入");
      await body.press("Control+s");
      await dialog.getByText("已保存的版本").tap();
      await button("应用选择").tap();
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await body.inputValue(), "另一个页面保存的版本");
      assert.equal(await input("article-tag").inputValue(), "异地标签");
      assert.ok(await button("保存更改").isDisabled());
      assert.equal(writes.length, 3);
      await viewport(1280, 800);
      responseMode = "normal";
    });

    await check("Visibility updates preserve edits from other tabs and recover after failure", async () => {
      await button("返回").click();
      await input("news-search").fill("");
      const row = page.locator("main li").filter({ has: button("编辑 输入测试") });
      const unpublish = async () => {
        await button("输入测试 的更多操作").click();
        await page.getByRole("menuitem", { name: "转为草稿" }).click();
      };
      rejectSave = true;
      await unpublish();
      await page.getByText("模拟状态切换失败").first().waitFor();
      await row.locator('[data-admin-status="published"]').waitFor();
      rejectSave = false;
      await unpublish();
      await row.locator('[data-admin-status="draft"]').waitFor();
      await row.getByText("其他标签页更新的正文").waitFor();
      assert.equal(await page.getByText("模拟状态切换失败").count(), 0);
      assert.deepEqual(visibilityChanges, [{ published: false }, { published: false }]);
    });

    await check("Mobile deletion keeps the title visible and requires a valid receipt", async () => {
      await viewport(320, 680);
      const target = button("编辑 输入测试");
      const confirm = button("确认删除 输入测试");
      const ask = async () => {
        await button("输入测试 的更多操作").tap();
        await page.getByRole("menuitem", { name: "删除内容" }).tap();
        await confirm.waitFor();
      };
      await ask();
      const titleBox = await target.boundingBox();
      const confirmBox = await confirm.boundingBox();
      assert.ok(titleBox && confirmBox && titleBox.width > 80 && confirmBox.y >= titleBox.y + titleBox.height);
      await button("取消删除").tap();
      assert.equal(deleteRequests, 0);
      await ask();
      await confirm.tap();
      await page.getByText(/删除失败/).first().waitFor();
      await target.waitFor();
      await ask();
      await confirm.tap();
      await target.waitFor({ state: "hidden" });
      assert.equal(deleteRequests, 2);
      assert.equal(await page.getByText(/删除失败/).count(), 0);
    });

    await check("Short post and article deep links", async () => {
      await viewport(390, 844);
      await goto("/dashboard/news/new?type=article");
      await input("article-title").waitFor();
      const help = button("语法速查");
      await help.tap();
      await page.getByText(/Ctrl .* 加粗/).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await help.press("Escape");
      assert.equal(await help.getAttribute("aria-expanded"), "false");
      await goto("/dashboard/news/new");
      await button("保存草稿").tap();
      await input("short-post-body-error").waitFor();
      assert.equal(writes.length, 3);
    });

    await check("Tab-local work draft survives reload without publishing", async () => {
      await viewport(320, 640);
      await goto("/dashboard/works/new");
      await input("work-title").fill("仅暂存");
      await input("work-title").press("Control+s");
      await button("清空重写").waitFor();
      await page.reload({ waitUntil: "domcontentloaded" });
      await ready();
      await button("清空重写").waitFor();
      assert.equal(await input("work-title").inputValue(), "仅暂存");
      await button("清空重写").tap();
      await button("继续编辑").tap();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      assert.equal(await input("work-title").inputValue(), "仅暂存");
      await button("清空重写").tap();
      await button("清空草稿").tap();
      await button("清空重写").waitFor({ state: "hidden" });
      assert.equal(await input("work-title").inputValue(), "");
      await input("work-title").fill("明确发布前的草稿");
      await button("暂存草稿").tap();
      await button("清空重写").waitFor();
      assert.equal(writes.length, 3);
      await button("发布作品").tap();
      await input("work-category-error").waitFor();
      await input("work-video-error").waitFor();
      await input("work-category").fill("测试分类");
    });

    await check("Media selection, search, cached refresh failure and retry", async () => {
      await button("从媒体库选择（缩略图）").tap();
      await button("选择 uploads/one.png").waitFor();
      const count = inventoryRequests;
      const search = page.getByLabel("搜索媒体文件");
      await search.fill("two");
      assert.equal(await button("选择 uploads/one.png").count(), 0);
      rejectInventory = true;
      await button("刷新媒体列表").tap();
      await page.getByText(/已保留上次/).waitFor();
      await button("选择 uploads/two.png").tap();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await button("更换（缩略图）").tap();
      await button("选择 uploads/one.png").waitFor();
      assert.equal(await search.inputValue(), "");
      assert.equal(inventoryRequests, count + 1);
      rejectInventory = false;
      await button("刷新媒体列表").tap();
      await page.getByText(/已保留上次/).waitFor({ state: "hidden" });
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
    });

    await check("Publish explicitly, then clear the local draft", async () => {
      await button("编辑地址（作品视频）").tap();
      await input("work-video-url").fill("/fixtures/three.mp4");
      await button("发布并返回").tap();
      await input("works-search").waitFor();
      assert.equal(writes.at(-1).path, "/api/videos");
      await button("新建作品").first().tap();
      await input("work-title").waitFor();
      assert.equal(await input("work-title").inputValue(), "");
      await button("返回").tap();
      await input("works-search").waitFor();
    });

    await check("The works toolbar returns in one step when Showreel closes", async () => {
      const toggle = button("Showreel");
      const panel = page.locator("[data-showreel-settings]");
      const gap = () => input("works-search").evaluate(field =>
        field.getBoundingClientRect().top - document.querySelector("main header").getBoundingClientRect().bottom);
      const initial = await gap();
      await toggle.press("Enter");
      await panel.waitFor();
      assert.ok(await gap() > initial);
      await toggle.tap();
      // At zero height the exit animation can still keep the panel mounted.
      await panel.waitFor({ state: "hidden" });
      assert.ok(Math.abs(await gap() - initial) <= 1, "collapsed Showreel left an extra gap");
      await panel.waitFor({ state: "detached" });
      assert.ok(Math.abs(await gap() - initial) <= 1, "toolbar moved when Showreel unmounted");
    });

    await check("Discard protection and ordering retry", async () => {
      await button("排序模式").tap();
      const next = page.locator('button[aria-label^="下移 "]:enabled').first();
      if (await page.locator("main ol li").count() < 2) {
        await page.locator("main ol li").first().waitFor();
      }
      if (await next.count()) await next.tap();
      else await page.locator('main ol [role="switch"]').first().tap();
      await button("退出排序").tap();
      await button("继续编辑").tap();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      rejectSave = true;
      await button("保存排序").tap();
      await page.getByText(/你的排序修改仍保留/).waitFor();
      rejectSave = false;
      await button("保存排序").tap();
      await page.locator("[data-order-actions]").waitFor({ state: "hidden" });
      assert.equal(writes.at(-1).path, "/api/videos/reorder");
    });

    await check("Settings conflict preserves both tabs' edits until the next explicit save", async () => {
      await viewport(390, 844);
      await goto("/dashboard/news");
      await button("编辑公告").tap();
      const field = input("notice-text");
      const initial = await field.inputValue();
      const localText = initial === "我编辑的公告" ? "我编辑的另一条公告" : "我编辑的公告";
      otherText = initial === "另一页的新公告" ? "另一页的修订稿" : "另一页的新公告";
      await field.fill(localText);
      await button("保存公告").tap();
      const dialog = page.getByRole("dialog");
      await dialog.getByText(otherText).waitFor();
      assert.ok(await button("应用选择").isDisabled());
      await dialog.getByRole("radio", { name: "我的修改" }).check();
      await button("应用选择").tap();
      await dialog.waitFor({ state: "hidden" });
      assert.equal(noticeWrites.length, 1);
      assert.equal(await field.inputValue(), localText);
      assert.equal(await input("notice-href").inputValue(), "/news?from=other");
      await field.press("Control+s");
      await page.waitForFunction(() => [...document.querySelectorAll("main button")]
        .some(el => el.textContent.trim() === "保存公告" && el.disabled));
      assert.equal(noticeWrites.length, 2);
      assert.equal(noticeWrites[1].expected.text, otherText);
      assert.equal(noticeWrites[1].draft.text, localText);
      assert.equal(noticeWrites[1].draft.href, "/news?from=other");
    });

    await check("A failed preview can recover without losing the search or reloading the inventory", async () => {
      await viewport(390, 844);
      rejectPreview = true;
      await goto("/dashboard/media");
      const search = input("media-search");
      await search.fill("one");
      const card = button("预览 uploads/one.png");
      await card.getByText("暂无预览").waitFor();
      const count = inventoryRequests;
      await card.tap();
      const dialog = page.getByRole("dialog");
      await dialog.getByText("预览加载失败").waitFor();
      await dialog.getByRole("link", { name: "打开原文件" }).waitFor();
      rejectPreview = false;
      await button("重试预览").tap();
      await dialog.locator("img").waitFor();
      await dialog.getByRole("status").waitFor({ state: "hidden" });
      assert.ok(await dialog.locator("img").evaluate(img => img.naturalWidth > 0));
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await card.locator("img").waitFor();
      assert.equal(await search.inputValue(), "one");
      assert.equal(inventoryRequests, count);
    });
  } finally {
    await page.close();
  }
}
