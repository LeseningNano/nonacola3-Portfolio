import { notFound, ok } from "@/lib/api-utils";

// Both values are parsed by the route schema. Each changed column must still
// have its old value or already match the retry. Check inside UPDATE itself.
export function editConditions(data: Record<string, unknown>, expected?: Record<string, unknown>) {
  return Object.entries(expected ?? {}).flatMap(([field, before]) =>
    Object.hasOwn(data, field) && data[field] !== undefined
      ? [{ OR: [{ [field]: before }, { [field]: data[field] }] }]
      : [],
  );
}

export function isMissingRecord(error: unknown) {
  return error !== null && typeof error === "object" && "code" in error && error.code === "P2025";
}

export async function saveAdminRecord<T>(
  save: () => Promise<T>,
  find: () => Promise<T | null>,
  revalidate: () => void,
) {
  let saved: T;
  try {
    saved = await save();
  } catch (error) {
    if (!isMissingRecord(error)) throw error;
    const current = await find();
    return current
      ? ok({ error: "其他页面已修改这条内容，请核对后再保存。", current }, 409)
      : notFound("内容已被删除，你的输入仍保留在编辑器中。");
  }
  revalidate();
  return ok(saved);
}
