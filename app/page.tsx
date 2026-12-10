import { preload } from "react-dom";
import { HomeHud } from "@/components/home-hud/home-hud";
import { getHero, getPublishedPosts, getShowreel, getSiteNotice, getVideos } from "@/lib/data";
import { DEFAULT_HERO_POSTER_URL, resolveHeroMedia } from "@/lib/hero";
import { ACTIVE_HOME_EVENT, resolveActiveHomeEvent } from "@/lib/home-event";
import { buildHudLatestWorks, buildHudNewsItems, HOME_HUD_NEWS_LIMIT } from "@/lib/home-hud";
import { resolveShowreel } from "@/lib/showreel";
import { resolveSiteNotice } from "@/lib/site-notice";
import type { PostItem } from "@/lib/types";

export const dynamic = "force-static";
export const revalidate = 86400;

export default async function Home() {
  const [heroRecord, videos, posts, showreelRecord, noticeRecord] = await Promise.all([
    getHero(),
    getVideos(),
    getPublishedPosts(),
    getShowreel(),
    getSiteNotice(),
  ]);
  const hero = resolveHeroMedia(heroRecord);
  const activeEvent = resolveActiveHomeEvent(ACTIVE_HOME_EVENT);
  const heroPosterHref =
    activeEvent?.heroPosterUrl ??
    (hero?.posterUrl?.trim() || DEFAULT_HERO_POSTER_URL);
  preload(heroPosterHref, { as: "image", fetchPriority: "high" });
  const showreel = resolveShowreel(showreelRecord);
  const worksCount = videos.length;
  const latestWorks = buildHudLatestWorks(videos);
  const serializedPosts: PostItem[] = posts.slice(0, HOME_HUD_NEWS_LIMIT).map((post) => ({
    id: post.id,
    title: post.title,
    body: post.title === null ? post.body : "",
    tag: post.tag,
    published: post.published,
    createdAt: new Date(post.createdAt).toISOString(),
  }));
  const newsItems = buildHudNewsItems(serializedPosts);

  return (
    <HomeHud
      heroVideoUrl={hero?.blobUrl ?? null}
      heroPosterUrl={hero?.posterUrl ?? null}
      worksCount={worksCount}
      latestWorks={latestWorks}
      newsItems={newsItems}
      showreel={{ showreelUrl: showreel.showreelUrl, videoType: showreel.videoType }}
      siteNotice={resolveSiteNotice(noticeRecord)}
      event={ACTIVE_HOME_EVENT}
    />
  );
}
