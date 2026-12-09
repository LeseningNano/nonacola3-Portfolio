import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { fail } from "@/lib/api-utils";
import {
  formatStorageError,
  isAllowedUploadContentType,
  MAX_MEDIA_UPLOAD_BYTES,
  sanitizeUploadKey,
} from "@/lib/r2-url";
import { createPresignedUpload } from "@/lib/r2.server";

export async function POST(req: NextRequest) {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  let body: { pathname?: unknown; contentType?: unknown; size?: unknown };
  try {
    body = (await req.json()) as { pathname?: unknown; contentType?: unknown; size?: unknown };
  } catch {
    return fail("Invalid JSON body", 400);
  }

  const key = typeof body.pathname === "string" ? sanitizeUploadKey(body.pathname) : null;
  if (!key) return fail("Invalid upload pathname", 422);

  const contentType = typeof body.contentType === "string" ? body.contentType.trim().toLowerCase() : "";
  if (!isAllowedUploadContentType(contentType)) {
    return fail("Unsupported file content type", 422);
  }

  if (
    typeof body.size !== "number" ||
    !Number.isFinite(body.size) ||
    body.size <= 0 ||
    body.size > MAX_MEDIA_UPLOAD_BYTES
  ) {
    return fail("File size exceeds 500MB limit", 422);
  }

  try {
    const signed = await createPresignedUpload({ key, contentType });
    return NextResponse.json(signed);
  } catch (error) {
    console.error("[blob-token] Failed to generate upload URL:", error);
    return fail(formatStorageError("Failed to generate upload URL", error), 502);
  }
}
