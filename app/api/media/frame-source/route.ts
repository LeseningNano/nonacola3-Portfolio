import { requireAdmin } from "@/lib/api-auth";
import { readFrameSource } from "@/lib/admin-frame-source";

export async function GET(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  return readFrameSource(request);
}
