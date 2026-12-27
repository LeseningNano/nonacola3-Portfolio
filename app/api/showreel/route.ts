import { NextResponse } from "next/server";
import { saveSetting } from "@/lib/admin-setting-write";
import { resolveShowreelSettings } from "@/lib/admin-settings";
import { requireAdmin } from "@/lib/api-auth";
import { fail, revalidateTags } from "@/lib/api-utils";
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

  const parsed = showreelMutateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "参数无效", 422);
  }
  const b = parsed.data;
  const meta = createShowreelMetaUpdate(b.posterUrl, b.duration);

  const fields = { showreelUrl: b.showreelUrl, videoType: b.videoType ?? "url", ...meta };
  return saveSetting({
    expected: b.expected,
    read: async db => resolveShowreelSettings(await db.showreel.findUnique({ where: { id: "singleton" } })),
    write: async db => resolveShowreelSettings(await db.showreel.upsert({
      where: { id: "singleton" },
      update: fields,
      create: { id: "singleton", ...fields },
    })),
    revalidate() {
      revalidateTags("showreel");
      revalidatePath("/");
      revalidatePath("/works");
    },
  });
}
