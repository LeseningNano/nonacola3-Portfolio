import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPost, getPublishedPosts } from "@/lib/data";
import { MarkdownBody } from "@/components/markdown-body";
import { NewsReturnLink } from "@/components/news-return-link";
import { formatFullDate } from "@/lib/news-timeline";
import { getArticleNeighbors } from "@/lib/news-neighbors";
import { buildNewsMetadata } from "@/lib/metadata";
import type { PostItem } from "@/lib/types";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await getPost(id);
  if (!post || post.title === null || !post.published) return {};
  return buildNewsMetadata({
    id: post.id,
    title: post.title,
    body: post.body,
    createdAt: post.createdAt,
  });
}

const META = "text-xs tracking-[0.24em] wrap-anywhere text-portfolio-muted";

export default async function NewsPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [post, posts] = await Promise.all([getPost(id), getPublishedPosts()]);
  if (!post || post.title === null || !post.published) notFound();

  const { older, newer } = getArticleNeighbors(
    posts.map((p): PostItem => ({ ...p, createdAt: new Date(p.createdAt).toISOString() })),
    post.id
  );

  return (
    <main className="portfolio-detail min-h-screen bg-[var(--portfolio-canvas)]">
      {/* 版心与作品详情页一致：单栏 max-w-5xl，文字和图片同宽 */}
      <div className="max-w-5xl mx-auto">
        <header>
          <p className={META}>
            {formatFullDate(post.createdAt)}
            {post.tag && <span> · {post.tag}</span>}
          </p>
          <h1 className="mt-2 wrap-anywhere text-4xl font-normal leading-[1.12] tracking-[-0.03em] text-white md:text-[56px]">
            {post.title}
          </h1>
          <div className="mt-10 mb-12 h-px bg-portfolio-line md:mt-12 md:mb-14" />
        </header>

        <MarkdownBody content={post.body} />

        <footer className="mt-16 border-t border-portfolio-line pt-8">
          {/* 上一篇（更早）/ 下一篇（更新），只在文章之间切换；没有的一侧留空 */}
          {(older || newer) && (
            <nav aria-label="文章导航" className="grid grid-cols-2 gap-6">
              <div>
                {older && (
                  <Link href={`/news/${older.id}`} className="group block wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    <span className={META}>← PREV</span>
                    <span className="mt-2 block text-sm leading-relaxed text-neutral-300 transition-colors group-hover:text-white md:text-base">
                      {older.title}
                    </span>
                  </Link>
                )}
              </div>
              <div className="text-right">
                {newer && (
                  <Link href={`/news/${newer.id}`} className="group block wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    <span className={META}>NEXT →</span>
                    <span className="mt-2 block text-sm leading-relaxed text-neutral-300 transition-colors group-hover:text-white md:text-base">
                      {newer.title}
                    </span>
                  </Link>
                )}
              </div>
            </nav>
          )}
          <Suspense fallback={null}>
            <NewsReturnLink className={`portfolio-action ${older || newer ? "mt-10" : ""}`} />
          </Suspense>
        </footer>
      </div>
    </main>
  );
}
