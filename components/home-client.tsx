"use client";

import { useEffect } from "react";
import { HeroVideo } from "@/components/hero-video";
import { VideoGrid } from "@/components/video-grid";
import { NewsSection } from "@/components/news-section";
import { AboutSection } from "@/components/about-section";
import { Footer } from "@/components/footer";
import { ServerNotice } from "@/components/server-notice";
import type { SiteNoticeValue } from "@/lib/site-notice";
import { ScrollMemory } from "@/components/scroll-memory";
import type { VideoRow, PostItem } from "@/lib/types";
import {
  SCROLL_CONTAINER_ID,
  SmoothScrollContainer,
} from "@/components/smooth-scroll-container";

export function HomeClient({
  heroVideoUrl,
  heroPosterUrl,
  videos,
  posts,
  showreel,
  siteNotice,
}: {
  heroVideoUrl: string | null;
  heroPosterUrl: string | null;
  videos: VideoRow[];
  posts: PostItem[];
  showreel: { showreelUrl: string; videoType: "url" | "upload" };
  siteNotice: SiteNoticeValue | null;
}) {
  // 从其他页面带锚点跳回主页时，滚动到目标板块
  useEffect(() => {
    const id = sessionStorage.getItem("pending-scroll");
    if (!id) return;
    sessionStorage.removeItem("pending-scroll");
    // 等渲染完成后计算位置
    setTimeout(() => {
      const container = document.getElementById(SCROLL_CONTAINER_ID);
      const el = document.getElementById(id);
      if (container && el) {
        container.dispatchEvent(
          new CustomEvent("smooth-scroll-to", { detail: { target: el.offsetTop } })
        );
      } else if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }, 300);
  }, []);

  return (
    <SmoothScrollContainer>
      <ServerNotice notice={siteNotice} />
      <ScrollMemory page="home" />
      <HeroVideo videoUrl={heroVideoUrl} posterUrl={heroPosterUrl} />
      <VideoGrid videos={videos} showreel={showreel} />
      <NewsSection posts={posts} />
      <AboutSection />
      <Footer />
    </SmoothScrollContainer>
  );
}
