import { getHero, getVideos, getPublishedPosts, getShowreel, getSiteNotice } from "@/lib/data";
import { resolveHeroMedia } from "@/lib/hero";
import { resolveShowreel } from "@/lib/showreel";
import { resolveSiteNotice } from "@/lib/site-notice";
import { selectHomeWorks } from "@/lib/works-index";
import { HOME_NEWS_LIMIT } from "@/lib/news-timeline";
import { getPostExcerpt } from "@/lib/post-excerpt";
import { HomeClient } from "@/components/home-client";
import type { VideoRow, PostItem } from "@/lib/types";

export const dynamic = "force-static";
export const revalidate = 300;

export default async function Home() {
  const [heroRecord, videos, posts, showreelRecord, noticeRecord] = await Promise.all([getHero(), getVideos(), getPublishedPosts(), getShowreel(), getSiteNotice()]);
  const hero = resolveHeroMedia(heroRecord);
  const showreel = resolveShowreel(showreelRecord);

  const serializedVideos: VideoRow[] = selectHomeWorks(videos.map((v) => ({
    id: v.id,
    title: v.title,
    description: null,
    summary: v.summary,
    role: v.role,
    tools: v.tools,
    category: v.category,
    embedUrl: v.embedUrl,
    thumbnail: v.thumbnail,
    featured: v.featured,
    order: v.order,
    date: v.date ? new Date(v.date).toISOString() : null,
  })));

  const serializedPosts: PostItem[] = posts.slice(0, HOME_NEWS_LIMIT).map((p) => ({
    id: p.id,
    title: p.title,
    body: p.title !== null ? getPostExcerpt(p.body) : p.body,
    tag: p.tag,
    published: p.published,
    createdAt: new Date(p.createdAt).toISOString(),
  }));

  return (
    <HomeClient
      heroVideoUrl={hero?.blobUrl ?? null}
      heroPosterUrl={hero?.posterUrl ?? null}
      videos={serializedVideos}
      posts={serializedPosts}
      showreel={{ showreelUrl: showreel.showreelUrl, videoType: showreel.videoType }}
      siteNotice={resolveSiteNotice(noticeRecord)}
    />
  );
}
