import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/api-auth";
import { success, fail, revalidateTags } from "@/lib/api-utils";
import { showreelMutateSchema } from "@/lib/schemas";
import { revalidatePath } from "next/cache";
import { getShowreel } from "@/lib/data";
import { createShowreelMetaUpdate, resolveShowreel } from "@/lib/showreel";

export async function GET() {
  try {
    return NextResponse.json(resolveShowreel(await getShowreel()));
  } catch {
    return NextResponse.json(resolveShowreel(null));
  }
}

export async function POST(request: Request) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const parsed = showreelMutateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数无效", 422);
  }
  const b = parsed.data;
  const meta = createShowreelMetaUpdate(b.posterUrl, b.duration);

  try {
    await db.showreel.upsert({
      where: { id: "singleton" },
      update: { showreelUrl: b.showreelUrl, videoType: b.videoType ?? "url", ...meta },
      create: { id: "singleton", showreelUrl: b.showreelUrl, videoType: b.videoType ?? "url", ...meta },
    });
    revalidateTags("showreel");
    revalidatePath("/");
    revalidatePath("/works");
    return success();
  } catch {
    return fail("Failed to update", 500);
  }
}
