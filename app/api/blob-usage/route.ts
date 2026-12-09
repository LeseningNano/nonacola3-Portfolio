import { NextResponse } from "next/server";
import { buildMediaReferenceIndex } from "@/lib/admin-media";
import {
  listAllManagedBlobs,
  loadMediaReferenceSnapshot,
} from "@/lib/admin-media.server";
import { requireAdmin } from "@/lib/api-auth";
import { formatStorageError } from "@/lib/r2-url";

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  try {
    const [blobs, snapshot] = await Promise.all([
      listAllManagedBlobs(),
      loadMediaReferenceSnapshot(),
    ]);
    const referenceIndex = buildMediaReferenceIndex(
      blobs.map(({ url }) => url),
      snapshot,
    );
    const totalSize = blobs.reduce((sum, blob) => sum + (blob.size || 0), 0);
    const count = blobs.length;

    const files = blobs.map((blob) => ({
      url: blob.url,
      pathname: blob.pathname,
      size: blob.size || 0,
      sizeMB: ((blob.size || 0) / (1024 * 1024)).toFixed(2),
      uploadedAt: blob.uploadedAt.toISOString(),
      references: referenceIndex[blob.url] ?? [],
    }));

    return NextResponse.json(
      {
        count,
        totalSize,
        totalSizeMB: (totalSize / (1024 * 1024)).toFixed(2),
        files,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("[blob-usage] Failed to load media inventory:", error);
    return NextResponse.json(
      { error: formatStorageError("Failed to load media inventory", error) },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
