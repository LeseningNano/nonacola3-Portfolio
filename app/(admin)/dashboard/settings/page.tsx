import { PageSettings } from "@/components/admin/page-settings";
import { db } from "@/lib/db";
import { DEFAULT_HERO_POSTER_URL, resolveHeroMedia } from "@/lib/hero";
import { resolveShowreel } from "@/lib/showreel";
import { resolveSiteNotice } from "@/lib/site-notice";

export default async function SettingsPage() {
  const [hero, showreel, notice] = await Promise.all([
    db.heroVideo.findUnique({ where: { id: "singleton" }, select: { blobUrl: true, posterUrl: true } }),
    db.showreel
      .findUnique({ where: { id: "singleton" }, select: { showreelUrl: true, videoType: true, posterUrl: true, duration: true } })
      .catch(async () => {
        const legacy = await db.showreel
          .findUnique({ where: { id: "singleton" }, select: { showreelUrl: true, videoType: true } })
          .catch(() => null);
        return legacy ? { ...legacy, posterUrl: null, duration: null } : null;
      }),
    db.siteNotice.findUnique({ where: { id: "singleton" } }).catch(() => null),
  ]);
  const heroMedia = resolveHeroMedia(hero);
  const showreelValue = resolveShowreel(showreel);

  return (
    <PageSettings
      initialHero={{
        videoUrl: heroMedia?.blobUrl ?? "",
        posterUrl: heroMedia?.posterUrl ?? DEFAULT_HERO_POSTER_URL,
      }}
      initialShowreel={{ url: showreelValue.showreelUrl, videoType: showreelValue.videoType, posterUrl: showreelValue.posterUrl, duration: showreelValue.duration }}
      initialNotice={resolveSiteNotice(notice)}
    />
  );
}
