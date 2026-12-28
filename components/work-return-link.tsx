"use client";

import { ArrowLeft } from "lucide-react";
import { ReturnLink, useReturnSource } from "@/components/scroll-memory";

// 从首页点进来：回首页（原位置，没有记录就回 works 板块）；其余：回 Works 页（原位置或顶部）
export function WorkReturnLinkView({ from }: { from: string | null }) {
  const fromHome = from === "home";

  return (
    <ReturnLink
      href={fromHome ? "/" : "/works"}
      page={fromHome ? "home" : "works"}
      section={fromHome ? "works" : undefined}
      className="portfolio-action"
    >
      <ArrowLeft className="w-4 h-4" />
      {fromHome ? "返回主页" : "返回作品列表"}
    </ReturnLink>
  );
}

export function WorkReturnLink() {
  const from = useReturnSource();
  return <WorkReturnLinkView from={from} />;
}
