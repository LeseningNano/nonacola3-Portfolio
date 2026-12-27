import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api-utils";
import type { ReorderItem } from "@/lib/admin-works";
import { reorderSchema } from "@/lib/schemas";

type ReorderRequest = Pick<NextRequest, "json">;

export type ReorderRouteDependencies = {
  authorize: () => Promise<Response | null>;
  commit: (items: ReorderItem[], previous?: ReorderItem[]) => Promise<ReorderItem[]>;
  revalidate: () => void;
};

export class OrderConflict extends Error {}

// Compare the visible ID sequence: legacy rows may have tied or sparse ranks.
export function createOrderPlan(items: ReorderItem[], previous: ReorderItem[] | undefined, current: ReorderItem[]) {
  const wanted = [...items].sort((a, b) => a.order - b.order);
  const before = previous && [...previous].sort((a, b) => a.order - b.order);
  const stored = new Map(current.map((row) => [row.id, row]));
  if (current.length !== items.length || wanted.some(({ id }) => !stored.has(id))) throw new OrderConflict();
  const sameOrder = (left: ReorderItem[], right: ReorderItem[]) => left.every(({ id }, i) => id === right[i].id);
  const moved = !before || !sameOrder(wanted, before);
  if (before && moved && !sameOrder(before, current) && !sameOrder(wanted, current)) throw new OrderConflict();

  const flags = new Map(before?.map((row) => [row.id, row.featured]));
  const changes = new Map(wanted.filter((row) => row.featured !== flags.get(row.id))
    .map((row) => [row.id, row.featured]));
  const updates: { id: string; data: Partial<Pick<ReorderItem, "featured" | "order">> }[] = [];
  const result = (moved ? wanted : current).map(({ id }, order) => {
    const row = stored.get(id)!;
    const featured = changes.get(id) ?? row.featured;
    const data = {
      ...(moved && row.order !== order && { order }),
      ...(featured !== row.featured && { featured }),
    };
    if (Object.keys(data).length) updates.push({ id, data });
    return { id, order, featured };
  });
  return { items: result, updates };
}

export async function handleReorderPost(
  req: ReorderRequest,
  dependencies: ReorderRouteDependencies,
) {
  const authorizationError = await dependencies.authorize();
  if (authorizationError) return authorizationError;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return fail("参数无效", 422);
  }

  const parsed = reorderSchema.safeParse(payload);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数无效", 422);
  }

  const { items, previous } = parsed.data;
  try {
    const result = await dependencies.commit(items, previous);
    dependencies.revalidate();
    return ok({ success: true, items: result });
  } catch (error) {
    if (error instanceof OrderConflict || (error && typeof error === "object" && "code" in error
      && (error.code === "P2034" || error.code === "P2025"))) {
      return fail("其他页面已更改作品列表，请载入最新列表后重新排序", 409);
    }
    throw error;
  }
}
