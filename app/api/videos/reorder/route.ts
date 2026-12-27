import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/api-auth";
import { revalidateTags } from "@/lib/api-utils";
import { createOrderPlan, handleReorderPost, type ReorderRouteDependencies } from "@/lib/admin-reorder";

const reorderRouteDependencies: ReorderRouteDependencies = {
  authorize: requireAdmin,
  commit: (items, previous) => db.$transaction(async (tx) => {
    const current = await tx.video.findMany({
      select: { id: true, order: true, featured: true },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    });
    const plan = createOrderPlan(items, previous, current);
    for (const { id, data } of plan.updates) {
      await tx.video.update({ where: { id }, data, select: { id: true } });
    }
    return plan.items;
  }, { isolationLevel: "Serializable" }),
  revalidate: () => revalidateTags("videos"),
};

export async function POST(req: NextRequest) {
  return handleReorderPost(req, reorderRouteDependencies);
}
