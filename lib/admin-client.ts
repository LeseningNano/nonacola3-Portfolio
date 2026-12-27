import type { ReorderItem } from "@/lib/admin-works";
import type { PostItem, Video } from "@/lib/types";

async function readAdminResponse(response: Response, fallback: string) {
  if (response.status === 401 || response.redirected && new URL(response.url).pathname === "/login") {
    throw new Error("登录已过期，请在新标签页重新登录后重试。");
  }
  if (response.status === 403) throw new Error("当前账号没有操作权限。");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object") {
    throw new Error(typeof data?.error === "string" && data.error.trim() ? data.error : fallback);
  }
  return data;
}

// A successful HTTP status alone could be a login page or an incomplete
// response. Clear unsaved changes only after the API acknowledges the write.
export async function confirmAdminWrite(response: Response, fallback: string) {
  const data = await readAdminResponse(response, fallback);
  if (data.success !== true) throw new Error(fallback);
}

type Settings = Record<string, string | boolean>;

// Only a complete, matching receipt may replace the editor's last saved values.
// A retry after losing a response can also find the requested values already stored.
export async function readSettingResult<T extends Settings>(response: Response, requested: T) {
  const fallback = "未能确认保存结果，已保留修改。请核对设置后重试。";
  const conflict = response.status === 409;
  const data = conflict
    ? await response.json().catch(() => null)
    : await readAdminResponse(response, fallback);
  const current = data?.current;
  const fields = Object.keys(requested);
  if (!current || typeof current !== "object" || Array.isArray(current)
    || Object.keys(current).length !== fields.length
    || fields.some(key => typeof current[key] !== typeof requested[key])
    || ("videoType" in current && current.videoType !== "upload" && current.videoType !== "url")) {
    throw new Error(fallback);
  }
  const matches = fields.every(key => current[key] === requested[key]);
  if (!conflict && (!matches || data.success !== true)) throw new Error(fallback);
  return { saved: matches, current: current as T };
}

export class EditConflict extends Error {
  constructor(readonly current: Video | PostItem) {
    super("其他页面已修改同一项内容，请核对后再保存。");
  }
}

function validDate(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function nullableText(value: unknown) {
  return value === null || typeof value === "string";
}

function isPost(item: Record<string, unknown>): item is Record<string, unknown> & PostItem {
  return typeof item.body === "string" && typeof item.published === "boolean"
    && nullableText(item.title) && nullableText(item.tag);
}

function isWork(item: Record<string, unknown>): item is Record<string, unknown> & Video {
  return typeof item.title === "string" && typeof item.category === "string" && typeof item.embedUrl === "string"
    && typeof item.featured === "boolean" && Number.isInteger(item.order) && validDate(item.updatedAt)
    && (item.date === null || validDate(item.date))
    && [item.thumbnail, item.description, item.summary, item.role, item.tools].every(nullableText);
}

async function readSavedItem<T extends Video | PostItem>(
  response: Response,
  expectedId: string | null | undefined,
  validate: (item: Record<string, unknown>) => item is Record<string, unknown> & T,
): Promise<T> {
  const fallback = "未能确认保存结果，已保留输入。请先检查列表再重试。";
  const conflict = response.status === 409 && Boolean(expectedId);
  const data = conflict
    ? (await response.json().catch(() => null))?.current
    : await readAdminResponse(response, fallback);
  if (!data || typeof data.id !== "string" || !data.id.trim() || (expectedId && data.id !== expectedId)
    || !validDate(data.createdAt) || !validate(data)) {
    throw new Error(fallback);
  }
  if (conflict) throw new EditConflict(data);
  return data;
}

export function readSavedWork(response: Response, expectedId?: string | null) {
  return readSavedItem<Video>(response, expectedId, isWork);
}

export function readSavedPost(response: Response, expectedId?: string) {
  return readSavedItem<PostItem>(response, expectedId, isPost);
}

export async function updatePostVisibility(id: string, published: boolean) {
  const response = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ published }),
  });
  const saved = await readSavedPost(response, id);
  if (saved.published !== published) {
    throw new Error("未能确认发布状态，请刷新后重试。");
  }
  return saved;
}

export async function readSavedOrder(response: Response, requested: ReorderItem[]): Promise<ReorderItem[]> {
  const data = await readAdminResponse(response, "保存排序失败");
  const ids = new Set(requested.map((row) => row.id));
  if (data.success !== true || !Array.isArray(data.items) || data.items.length !== ids.size ||
    !data.items.every((row: ReorderItem, index: number) =>
      row && row.order === index && typeof row.featured === "boolean" && ids.delete(row.id))) {
    throw new Error("未能确认排序结果，请检查后重试");
  }
  return data.items;
}

export async function readWorkList(response: Response): Promise<Video[]> {
  const fallback = "无法加载最新作品列表";
  const data = await readAdminResponse(response, fallback);
  if (!Array.isArray(data) || !data.every((item) => item && typeof item.id === "string"
    && item.id.trim() && validDate(item.createdAt) && isWork(item))
    || new Set(data.map((item) => item.id)).size !== data.length) throw new Error(fallback);
  return data;
}
