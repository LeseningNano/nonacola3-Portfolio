import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getVideo, getVideos } from "@/lib/data";
import { WorkPlayer } from "@/components/work-player";
import { MarkdownBody } from "@/components/markdown-body";
import { RelatedWorkCards } from "@/components/related-work-cards";
import { WorkDetailMetadata } from "@/components/work-detail-metadata";
import { WorkReturnLink } from "@/components/work-return-link";
import { pickRelatedVideos } from "@/lib/utils";
import { formatFullDate } from "@/lib/news-timeline";
import { buildWorkMetadata } from "@/lib/metadata";
import type { VideoRow } from "@/lib/types";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const video = await getVideo(id);
  if (!video) return {};
  return buildWorkMetadata(video);
}

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [video, allVideos] = await Promise.all([getVideo(id), getVideos()]);
  if (!video) notFound();

  const serializedAll: VideoRow[] = allVideos.map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description,
    summary: v.summary,
    role: v.role,
    tools: v.tools,
    category: v.category,
    embedUrl: v.embedUrl,
    thumbnail: v.thumbnail,
    featured: v.featured,
    order: v.order,
    date: v.date ? new Date(v.date).toISOString() : null,
  }));
  const related = pickRelatedVideos(serializedAll, video, 4);

  return (
    <main className="portfolio-detail min-h-screen bg-[var(--portfolio-canvas)]">
      <div className="max-w-5xl mx-auto">
        <WorkPlayer videoId={video.id} embedUrl={video.embedUrl} title={video.title} />

        {/* 标题区与文章页同一套：等宽小字的日期 · 分类，常规字重大标题（作品标题常较长，比文章页略小） */}
        <p className="mt-8 text-xs tracking-[0.24em] wrap-anywhere text-portfolio-muted">
          {[video.date ? formatFullDate(video.date) : null, video.category || null].filter(Boolean).join(" · ")}
        </p>
        <h1 className="mt-2 wrap-anywhere text-3xl font-normal leading-[1.15] tracking-[-0.03em] text-white md:text-[44px]">
          {video.title}
        </h1>

        {video.summary && (
          <p className="text-neutral-300 mt-6 text-base md:text-lg leading-relaxed wrap-anywhere">{video.summary}</p>
        )}
        <WorkDetailMetadata role={video.role} tools={video.tools} />
        {video.description && (
          <div className="mt-8 border-t border-portfolio-line pt-6">
            <h2 className="text-sm font-medium text-neutral-400 mb-3">关于</h2>
            <MarkdownBody content={video.description} />
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <a
            href={video.embedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="portfolio-action"
          >
            跳转至视频
            <ExternalLink className="w-4 h-4" />
          </a>
          <Suspense fallback={null}>
            <WorkReturnLink />
          </Suspense>
        </div>

        {related.length > 0 && (
          <div className="mt-16">
            <h2 className="text-2xl md:text-3xl font-normal tracking-tight" style={{ fontFamily: "var(--font-bitcount)" }}>
              more.
            </h2>
            <p className="text-sm md:text-base text-neutral-400 mt-1">相关作品</p>
            <Suspense fallback={null}>
              <RelatedWorkCards works={related} />
            </Suspense>
          </div>
        )}
      </div>
    </main>
  );
}
