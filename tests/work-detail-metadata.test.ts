import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkDetailMetadata } from "../components/work-detail-metadata";

test("work detail shows only populated role and tools fields", () => {
  const both = renderToStaticMarkup(createElement(WorkDetailMetadata, { role: "  剪辑  ", tools: "After Effects" }));
  assert.match(both, /负责内容/);
  assert.match(both, />剪辑</);
  assert.match(both, /使用工具/);
  assert.match(both, /After Effects/);

  const roleOnly = renderToStaticMarkup(createElement(WorkDetailMetadata, { role: "导演", tools: "  " }));
  assert.match(roleOnly, /负责内容/);
  assert.doesNotMatch(roleOnly, /使用工具/);
  assert.equal(renderToStaticMarkup(createElement(WorkDetailMetadata, { role: null, tools: " " })), "");
});
