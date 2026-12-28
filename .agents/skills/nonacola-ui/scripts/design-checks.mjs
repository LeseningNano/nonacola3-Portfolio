// Runs in the page. Compare rendered edges, never collect text or field values.
export function checkDesign() {
  const issues = new Set();
  const near = (actual, expected, label, tolerance = 1) => {
    if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
      issues.add(`${label}: ${actual.toFixed(1)}px, expected ${expected}px`);
    }
  };
  const box = el => el.getBoundingClientRect();
  const visible = el => el.getClientRects().length && box(el).width > 0 && box(el).height > 0;
  const edges = (a, b, label) => {
    near(box(a).left, box(b).left, label + " left");
    near(box(a).right, box(b).right, label + " right");
  };
  const main = document.querySelector("main");
  if (!main) return ["missing main landmark"];
  const width = document.documentElement.clientWidth;
  const path = location.pathname;
  const fieldHeight = innerWidth < 640 ? 44 : 36;
  const checkInsets = (style, expected, label) => {
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      near(parseFloat(style["padding" + side]), expected, label + " " + side, 0.1);
    }
  };
  if (path.startsWith("/dashboard")) {
    const header = main.querySelector("header");
    const frame = main.firstElementChild;
    if (header && frame) edges(header, frame, "workspace header");
    if (frame) {
      const sidebar = innerWidth >= 768 ? 224 : 0;
      const gutter = innerWidth >= 1024 ? 32 : innerWidth >= 768 ? 24 : 16;
      const inset = Math.max(gutter, (width - sidebar - 1440) / 2);
      near(box(frame).left, sidebar + inset, "workspace left");
      near(width - box(frame).right, inset, "workspace right");
    }
    for (const panel of main.querySelectorAll(".admin-surface")) {
      if (!visible(panel)) continue;
      const style = getComputedStyle(panel);
      for (const corner of ["TopLeft", "TopRight", "BottomLeft", "BottomRight"]) {
        near(parseFloat(style["border" + corner + "Radius"]), 12, "panel radius", 0.1);
      }
      for (const side of ["Top", "Right", "Bottom", "Left"]) {
        if (style["border" + side + "Width"] !== "1px") issues.add("panel needs one 1px border");
      }
      if (panel.matches(".admin-panel-body")) checkInsets(style, innerWidth < 640 ? 16 : 20, "panel inset");
    }
    const firstPanel = main.querySelector(".admin-surface");
    if (header && firstPanel && header !== firstPanel && header.children.length) {
      const bottom = Math.max(...Array.from(header.children, el => box(el).bottom));
      near(box(firstPanel).top - bottom, 24, "page heading to first panel");
    }
    if (path === "/dashboard/works" && header && innerWidth >= 320) {
      const actions = [...header.querySelectorAll("button")].filter(visible);
      if (actions.some(action => Math.abs(box(action).top - box(actions[0]).top) > 1)) {
        issues.add("works header actions wrapped");
      }
    }
    const search = main.querySelector("input[type=search]");
    const toolbar = search?.closest(".admin-surface");
    if (header && toolbar) {
      edges(header, toolbar, "list toolbar");
      checkInsets(getComputedStyle(toolbar), 8, "toolbar inset");
      near(box(search.parentElement).height, fieldHeight, "search height");
      const filters = toolbar.querySelector('[role="group"]');
      if (filters && Math.abs(box(filters).top - box(search).top) < 8) {
        near(box(filters).height, box(search.parentElement).height, "filter/search height");
      }
      const row = main.querySelector(".admin-list-rows > li");
      const list = row?.closest(".admin-surface");
      if (list) {
        edges(toolbar, list, "list");
        near(box(list).top - box(toolbar).bottom, 16, "toolbar to list");
        checkInsets(getComputedStyle(list), 8, "list inset");
        checkInsets(getComputedStyle(row), 12, "row inset");
        if (row.nextElementSibling) {
          const divider = getComputedStyle(row.nextElementSibling, "::before");
          near(parseFloat(divider.borderTopWidth), 1, "list divider width", 0.1);
          near(parseFloat(divider.left), 12, "list divider inset", 0.1);
        }
      }
    }
    for (const field of main.querySelectorAll('input[data-slot="input"]')) {
      if (!visible(field)) continue;
      const style = getComputedStyle(field);
      near(box(field).height, fieldHeight, "form field height");
      near(parseFloat(style.borderRadius), 6, "form field radius", 0.1);
      for (const side of ["Left", "Right"]) near(parseFloat(style["padding" + side]), 12, "field inset", 0.1);
    }
    for (const action of document.querySelectorAll(".admin-compact, main header button, main [data-slot=menu-trigger], [data-markdown-editor] [role=group] button")) {
      if (!visible(action)) continue;
      const labelled = action.innerText.trim() && !action.matches("[data-slot=dialog-close]");
      if (labelled) near(parseFloat(getComputedStyle(action).fontSize), 13, "compact action text", 0.05);
      for (const icon of action.querySelectorAll("svg")) {
        if (visible(icon)) near(box(icon).width, labelled ? 14 : 16, "action icon", 0.1);
      }
    }
    for (const label of main.querySelectorAll("[data-admin-status], [role=group] .font-admin-mono, article p.font-admin-mono")) {
      if (visible(label)) near(parseFloat(getComputedStyle(label).fontSize), 12, "auxiliary text", 0.1);
    }
    if (path === "/dashboard/media") {
      for (const badge of main.querySelectorAll('article button[aria-haspopup="dialog"] > span:last-child')) {
        if (!visible(badge)) continue;
        near(parseFloat(getComputedStyle(badge).fontSize), 12, "media type label", 0.1);
        const icon = badge.querySelector("svg");
        if (icon) near(box(icon).width, 12, "media type badge", 0.1);
      }
    }
  } else if (/^\/(works|news)(\/|$)/.test(path)) {
    const gutter = innerWidth < 640 ? 20 : innerWidth < 768 ? 32 : 48;
    const inset = path === "/works" ? Math.max(0, (width - 1200) / 2) + gutter
      : path === "/news" ? Math.max(innerWidth >= 1024 ? 64 : gutter, (width - 1792) / 2)
      : Math.max(gutter, (width - 1024) / 2);
    const first = path === "/news" ? main.querySelector(".page-cap") : main.firstElementChild;
    if (first) {
      near(box(first).left, inset, "public left gutter");
      near(width - box(first).right, inset, "public right gutter");
      near(parseFloat(getComputedStyle(main).paddingTop), 96, "public top inset");
    }
    if (/^\/(works|news)\/[^/]+$/.test(path)) {
      const from = new URLSearchParams(location.search).get("from");
      const work = path.startsWith("/works/");
      const expected = work ? (from === "home" ? "/" : "/works") : (from === "news" ? "/news" : "/");
      const back = main.querySelector("a[data-return-page]");
      if (back?.getAttribute("href") !== expected) issues.add("incorrect detail return link");
      if (back && box(back).height < 44) issues.add("detail return link below 44px");
      if (work) {
        for (const card of main.querySelectorAll('a[href^="/works/"]:has([data-vt-id])')) {
          if (new URL(card.href).searchParams.get("from") !== (from === "home" ? "home" : null)) {
            issues.add("incorrect source on related work");
          }
        }
      }
    }
    const footer = main.parentElement?.querySelector(":scope > footer");
    if ((path === "/news" || path === "/works") && !footer) issues.add("missing page footer");
    if (first && footer) {
      const copyright = footer.querySelector("p");
      if (copyright) near(box(copyright).left, box(first).left, "footer alignment");
      if (box(footer).bottom < innerHeight - 1) issues.add("footer stranded above viewport bottom");
      if (path === "/works") {
        const locales = main.querySelectorAll("[data-works-language-toggle] button");
        if (locales.length !== 2 || [...locales].filter(el => el.getAttribute("aria-pressed") === "true").length !== 1) {
          issues.add("works language selection missing");
        }
        for (const locale of locales) {
          if (Math.min(box(locale).width, box(locale).height) < 44) issues.add("language action below 44px");
        }
        const contact = main.querySelector('[aria-labelledby="contact-heading"]');
        if (contact) near(box(footer).top - box(contact).bottom, innerWidth < 768 ? 64 : 96, "contact to footer");
      }
    }
  } else if (path === "/") {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches &&
        getComputedStyle(document.documentElement).scrollBehavior === "smooth") {
      issues.add("smooth page scroll with reduced motion");
    }
    const notice = main.querySelector("[data-site-notice]:not([inert])");
    for (const zone of main.querySelectorAll("[data-hud-zone]")) {
      if (notice && innerWidth >= 768 && box(notice).bottom > box(zone).top + 1) {
        issues.add("site notice covers the HUD");
      }
      if (zone.scrollWidth > zone.clientWidth + 1) issues.add("HUD zone overflows horizontally");
      if (innerWidth >= 768 && (box(zone).top < -1 || box(zone).bottom > innerHeight + 1)) {
        issues.add("HUD zone clipped vertically");
      }
    }
    const info = main.querySelector('[aria-controls="hud-info-panel"]');
    if (info && (innerWidth >= 768 || info.getAttribute("aria-expanded") === "true") &&
        (box(info).top < -1 || box(info).bottom > innerHeight + 1)) {
      issues.add("HUD info button outside viewport");
    }
    for (const el of document.querySelectorAll("[data-site-notice] :is(button,a)")) {
      if (Math.min(box(el).width, box(el).height) < 44) issues.add("notice action below 44px");
    }
  }
  return [...issues];
}
