import "server-only";

import {
  collectAllManagedBlobs,
  type ManagedBlob,
  type MediaReferenceSnapshot,
} from "@/lib/admin-media";
import { db } from "@/lib/db";
import { deleteR2ObjectByUrl, listR2ObjectsPage } from "@/lib/r2.server";

export async function loadMediaReferenceSnapshot(): Promise<MediaReferenceSnapshot> {
  const [hero, showreel, videos, posts] = await Promise.all([
    db.heroVideo.findUnique({ where: { id: "singleton" }, select: { blobUrl: true, posterUrl: true } }),
    db.showreel
      .findUnique({
        where: { id: "singleton" },
        select: { showreelUrl: true, videoType: true, posterUrl: true },
      })
      .catch(async () => {
        const legacy = await db.showreel
          .findUnique({ where: { id: "singleton" }, select: { showreelUrl: true, videoType: true } })
          .catch(() => null);
        return legacy ? { ...legacy, posterUrl: null } : null;
      }),
    db.video.findMany({
      select: { id: true, title: true, embedUrl: true, thumbnail: true, description: true },
    }),
    db.post.findMany({ select: { id: true, title: true, body: true } }),
  ]);

  return { hero, showreel, videos, posts };
}

export async function listAllManagedBlobs(): Promise<ManagedBlob[]> {
  return collectAllManagedBlobs(listR2ObjectsPage);
}

export async function deleteManagedMedia(url: string): Promise<void> {
  await deleteR2ObjectByUrl(url);
}
