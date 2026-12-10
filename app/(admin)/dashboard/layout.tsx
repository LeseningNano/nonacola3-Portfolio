import { redirect } from "next/navigation";
import { AdminWorkbenchShell } from "@/components/admin/admin-shell";
import { serializeAdminPost } from "@/lib/admin-news";
import { serializeAdminWork } from "@/lib/admin-works";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEFAULT_HERO_POSTER_URL, resolveHeroMedia } from "@/lib/hero";
import { resolveShowreel } from "@/lib/showreel";
import { resolveSiteNotice } from "@/lib/site-notice";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (session?.user?.role !== "admin") {
    redirect("/login");
  }

  const [works, posts, heroRecord, showreelRecord, noticeRecord] = await Promise.all([
    db.video.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    db.post.findMany({ orderBy: { createdAt: "desc" } }),
    db.heroVideo
      .findUnique({ where: { id: "singleton" }, select: { blobUrl: true, posterUrl: true } })
      .catch(() => null),
    db.showreel
      .findUnique({
        where: { id: "singleton" },
        select: { showreelUrl: true, videoType: true, posterUrl: true, duration: true },
      })
      .catch(async () => {
        const legacy = await db.showreel
          .findUnique({
            where: { id: "singleton" },
            select: { showreelUrl: true, videoType: true },
          })
          .catch(() => null);
        return legacy ? { ...legacy, posterUrl: null, duration: null } : null;
      }),
    db.siteNotice.findUnique({ where: { id: "singleton" } }).catch(() => null),
  ]);

  const heroMedia = resolveHeroMedia(heroRecord);
  const showreelValue = resolveShowreel(showreelRecord);

  return (
    <AdminWorkbenchShell
      userName={session.user.name}
      initialData={{
        works: works.map(serializeAdminWork),
        posts: posts.map(serializeAdminPost),
        hero: {
          videoUrl: heroMedia?.blobUrl ?? "",
          posterUrl: heroMedia?.posterUrl ?? DEFAULT_HERO_POSTER_URL,
        },
        showreel: {
          url: showreelValue.showreelUrl,
          videoType: showreelValue.videoType,
          posterUrl: showreelValue.posterUrl,
          duration: showreelValue.duration,
        },
        notice: resolveSiteNotice(noticeRecord),
      }}
    >
      {children}
    </AdminWorkbenchShell>
  );
}
