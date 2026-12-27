import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { editConditions, isMissingRecord, saveAdminRecord } from "@/lib/admin-record";
import { requireAdmin } from "@/lib/api-auth";
import { ok, success, fail, notFound, revalidateTags } from "@/lib/api-utils";
import { postUpdateSchema, postVisibilitySchema } from "@/lib/schemas";
import { normalizeAdminPostTitle } from "@/lib/admin-news";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const { id } = await params;
  const parsed = postUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数无效", 422);
  }
  const b = parsed.data;
  if (b.body !== undefined && !b.body.trim()) return fail("内容不能为空");
  const data = {
    ...(b.title !== undefined && { title: normalizeAdminPostTitle(b.title) }),
    ...(b.body !== undefined && { body: b.body.trim() }),
    ...(b.tag !== undefined && { tag: b.tag?.trim() || null }),
    ...(b.published !== undefined && { published: b.published }),
  };

  return saveAdminRecord(
    () => db.post.update({ where: { id, AND: editConditions(data, b.expected) }, data }),
    () => db.post.findUnique({ where: { id } }),
    () => revalidateTags("posts"),
  );
}

// A list can be older than the editor in another tab. Never write its copy of
// the title, body or tag when changing publication status.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const parsed = postVisibilitySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("请指定发布状态", 422);
  const { id } = await params;
  try {
    const post = await db.post.update({ where: { id }, data: parsed.data });
    revalidateTags("posts");
    return ok(post);
  } catch (error) {
    if (isMissingRecord(error)) {
      return notFound("内容已不存在，请刷新列表。");
    }
    throw error;
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const { id } = await params;
  try {
    await db.post.delete({ where: { id } });
  } catch (error) {
    if (isMissingRecord(error)) return notFound("内容已不存在，请刷新列表。");
    throw error;
  }
  revalidateTags("posts");
  return success();
}
