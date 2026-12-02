import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/api-auth";
import { success, fail } from "@/lib/api-utils";
import { db } from "@/lib/db";
import { getSiteNotice } from "@/lib/data";
import { siteNoticeMutateSchema } from "@/lib/schemas";
import { resolveSiteNotice } from "@/lib/site-notice";

export async function GET() {
  return NextResponse.json(resolveSiteNotice(await getSiteNotice()), {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60" },
  });
}

export async function PUT(request: Request) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;
  let payload: unknown;
  try { payload = await request.json(); } catch { return fail("Invalid JSON", 400); }
  const parsed = siteNoticeMutateSchema.safeParse(payload);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid notice", 422);
  try {
    await db.siteNotice.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", ...parsed.data },
      update: parsed.data,
    });
    revalidateTag("notice", { expire: 0 });
    revalidatePath("/");
    return success();
  } catch {
    return fail("Failed to update", 500);
  }
}
