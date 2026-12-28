import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { NewsTimeline } from "@/components/news-section";
import { ScrollMemory } from "@/components/scroll-memory";
import { SectionHeading } from "@/components/section-heading";
import { SmoothScrollContainer } from "@/components/smooth-scroll-container";
import { getPublishedPosts } from "@/lib/data";
import { DEFAULT_OG_IMAGE, SITE_NAME } from "@/lib/metadata";
import type { PostItem } from "@/lib/types";

export const dynamic = "force-static";
export const revalidate = 86400;

const description = "nonacola3 的全部文章与最新动态。";

export const metadata: Metadata = {
  title: "News",
  description,
  openGraph: {
    title: "News — nonacola3",
    description,
    type: "website",
    url: "/news",
    siteName: SITE_NAME,
    locale: "zh_CN",
    images: [{ url: DEFAULT_OG_IMAGE, alt: "News — nonacola3" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "News — nonacola3",
    description,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function NewsPage() {
  const records = await getPublishedPosts();
  const posts: PostItem[] = records.map((post) => ({
    ...post,
    createdAt: new Date(post.createdAt).toISOString(),
  }));

  return (
    <SmoothScrollContainer className="flex min-h-screen flex-col bg-[var(--portfolio-canvas)] text-white">
      <ScrollMemory page="news" />
      <main className="w-full grow shrink-0 px-[var(--ui-page-gutter)] pt-24 lg:px-16">
        <div className="page-cap">
          <SectionHeading as="h1" title="news." subtitle="全部动态" />
          <NewsTimeline posts={posts} limit={Infinity} from="news" />
        </div>
      </main>
      <Footer />
    </SmoothScrollContainer>
  );
}
