"use client";

import { useSearchParams } from "next/navigation";
import { ReturnLink } from "@/components/scroll-memory";

export function NewsReturnLinkView({ from, className }: { from: string | null; className?: string }) {
  const fromArchive = from === "news";
  return (
    <ReturnLink
      href={fromArchive ? "/news" : "/"}
      page={fromArchive ? "news" : "home"}
      section={fromArchive ? undefined : "news"}
      className={className}
    >
      ← 返回 News
    </ReturnLink>
  );
}

export function NewsReturnLink({ className }: { className?: string }) {
  return <NewsReturnLinkView from={useSearchParams().get("from")} className={className} />;
}
