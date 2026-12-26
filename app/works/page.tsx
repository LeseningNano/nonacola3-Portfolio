import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { ScrollMemory } from "@/components/scroll-memory";
import { WorksIntro } from "@/components/works-index/works-intro";
import { ShowreelFeature } from "@/components/works-index/showreel-feature";
import { SmoothScrollContainer } from "@/components/smooth-scroll-container";
import { WorksLanguageProvider } from "@/components/works-index/works-language-provider";
import { WorksLanguageToggle } from "@/components/works-index/works-language-toggle";
import { WorksPageCopy } from "@/components/works-index/works-page-copy";
import { siteConfig } from "@/lib/config";
import { getShowreel, getVideos } from "@/lib/data";
import { DEFAULT_OG_IMAGE, SITE_NAME } from "@/lib/metadata";
import type { VideoRow } from "@/lib/types";
import {
  groupWorksByYear,
  normalizeShowreelType,
  selectFeaturedWorks,
} from "@/lib/works-index";

export const dynamic = "force-static";
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Works",
  description: "Selected PV, motion design, compositing and 3D work by nonacola3.",
  openGraph: {
    title: "Works — nonacola3",
    description: "Selected PV, motion design, compositing and 3D work by nonacola3.",
    type: "website",
    url: "/works",
    siteName: SITE_NAME,
    images: [{ url: DEFAULT_OG_IMAGE, alt: "Works — nonacola3" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Works — nonacola3",
    description: "Selected PV, motion design, compositing and 3D work by nonacola3.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function WorksPage() {
  const [records, showreel] = await Promise.all([getVideos(), getShowreel()]);
  const works: VideoRow[] = records.map((work) => ({
    id: work.id,
    title: work.title,
    description: null,
    summary: work.summary,
    role: work.role,
    tools: work.tools,
    category: work.category,
    embedUrl: work.embedUrl,
    thumbnail: work.thumbnail,
    featured: work.featured,
    order: work.order,
    date: work.date ? new Date(work.date).toISOString() : null,
  }));
  const selected = selectFeaturedWorks(works);
  const groups = groupWorksByYear(works);

  return (
    <SmoothScrollContainer className="min-h-screen bg-[var(--portfolio-canvas)] text-white">
      <WorksLanguageProvider>
        <ScrollMemory page="works" />
        <main className="mx-auto max-w-[var(--ui-works-max)] px-5 pb-20 pt-24 sm:px-8 md:px-12 md:pt-24">
          <WorksIntro
            headerAction={
              <div className="shrink-0" data-works-language-toggle="">
                <WorksLanguageToggle />
              </div>
            }
          >
            {showreel?.showreelUrl?.trim() && (
              <div className="mt-6 md:mt-7">
                <ShowreelFeature
                  showreelUrl={showreel.showreelUrl}
                  videoType={normalizeShowreelType(showreel.videoType)}
                  posterUrl={showreel.posterUrl}
                  duration={showreel.duration}
                />
              </div>
            )}
          </WorksIntro>

          <WorksPageCopy selected={selected} groups={groups} email={siteConfig.email} />
        </main>
        <Footer width="works" />
      </WorksLanguageProvider>
    </SmoothScrollContainer>
  );
}
