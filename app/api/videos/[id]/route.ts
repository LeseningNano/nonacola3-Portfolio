import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { editConditions, isMissingRecord, saveAdminRecord } from "@/lib/admin-record";
import { requireAdmin } from "@/lib/api-auth";
import { ok, success, notFound, fail, revalidateTags } from "@/lib/api-utils";
import { videoUpdateSchema } from "@/lib/schemas";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await db.video.findUnique({ where: { id } });
  if (!video) return notFound();
  return ok(video);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const { id } = await params;
  const parsed = videoUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数无效", 422);
  }
  const { expected, date, ...fields } = parsed.data;
  const data = { ...fields, ...(date !== undefined && { date: date ? new Date(date) : null }) };
  if (!Object.keys(data).length) return fail("没有可保存的作品更改", 422);
  return saveAdminRecord(
    () => db.video.update({ where: { id, AND: editConditions(data, expected) }, data }),
    () => db.video.findUnique({ where: { id } }),
    () => revalidateTags("videos"),
  );
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const { id } = await params;
  try {
    await db.video.delete({ where: { id } });
  } catch (error) {
    if (isMissingRecord(error)) return notFound("作品已不存在，请刷新列表。");
    throw error;
  }
  revalidateTags("videos");
  return success();
}
