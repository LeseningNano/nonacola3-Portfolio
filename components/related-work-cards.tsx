"use client";

import { useSearchParams } from "next/navigation";
import { WorkCard } from "@/components/work-card";
import { formatWorkMeta, getWorkYear } from "@/lib/works-index";
import type { VideoRow } from "@/lib/types";

export function RelatedWorkCardsView({ works, from }: { works: VideoRow[]; from: string | null }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {works.map((work) => (
        <WorkCard
          key={work.id}
          work={work}
          href={`/works/${work.id}${from === "home" ? "?from=home" : ""}`}
          meta={formatWorkMeta([work.category, getWorkYear(work.date)])}
          sizes="(max-width: 639px) calc(100vw - 48px), (max-width: 1023px) 50vw, 25vw"
        />
      ))}
    </div>
  );
}

export function RelatedWorkCards({ works }: { works: VideoRow[] }) {
  const from = useSearchParams().get("from");
  return <RelatedWorkCardsView works={works} from={from} />;
}
