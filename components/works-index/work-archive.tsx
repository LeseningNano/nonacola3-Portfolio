"use client";

import { useState } from "react";
import { IntentPrefetchLink } from "@/components/intent-prefetch-link";
import { useWorksLanguage } from "@/components/works-index/works-language-provider";
import { createFilmography, type WorkYearGroup } from "@/lib/works-index";

interface WorkArchiveProps {
  groups: WorkYearGroup[];
}

export function getWorkCategories(groups: WorkYearGroup[]): string[] {
  const categories = new Set<string>();
  for (const group of groups) {
    for (const work of group.works) {
      const category = work.category.trim();
      if (category) categories.add(category);
    }
  }
  return [...categories];
}

export function filterWorkGroupsByCategory(
  groups: WorkYearGroup[],
  category: string | null
): WorkYearGroup[] {
  if (category === null) return groups;
  return groups
    .map((group) => ({
      ...group,
      works: group.works.filter((work) => work.category.trim() === category),
    }))
    .filter((group) => group.works.length > 0);
}

export function WorkArchive({ groups }: WorkArchiveProps) {
  const { copy } = useWorksLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const categories = getWorkCategories(groups);
  const visibleGroups = filterWorkGroupsByCategory(groups, selectedCategory);
  const filmography = createFilmography(visibleGroups);
  const filterOptions = [
    { value: null, label: copy.archive.allCategories },
    ...categories.map((category) => ({ value: category, label: category })),
  ];

  return (
    <div>
      {categories.length >= 2 && (
        <div role="group" aria-label={copy.archive.filterLabel} className="mb-8 flex flex-wrap gap-2">
          {filterOptions.map(({ value, label }) => {
            const active = selectedCategory === value;
            return (
              <button
                key={value ?? "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(value)}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  active
                    ? "border-white text-white"
                    : "border-neutral-400 text-neutral-400 hover:border-white hover:text-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
      <div className="space-y-16">
        {filmography.map((group) => (
          <section key={group.label} aria-labelledby={`works-year-${group.label}`}>
            <h3 id={`works-year-${group.label}`} className="mb-3 text-[13px] tracking-[0.2em] text-neutral-400">
              {group.label}
            </h3>
            <ol start={group.entries[0]?.sequence}>
              {group.entries.map(({ work, sequence }) => (
                <li key={work.id}>
                  <IntentPrefetchLink
                    href={`/works/${work.id}`}
                    className="row-sweep group grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 border-t border-neutral-800 px-2 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:grid-cols-[3rem_minmax(0,1fr)_minmax(10rem,0.35fr)_auto]"
                  >
                    <span className="text-xs tabular-nums text-neutral-500">
                      {String(sequence).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm text-neutral-200 transition-colors group-hover:text-white md:text-base">
                        {work.title}
                      </span>
                      <span className="mt-1 block text-xs text-neutral-500 md:hidden">
                        {work.category}
                      </span>
                    </span>
                    <span className="hidden text-sm text-neutral-500 md:block">
                      {work.category}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-neutral-500 transition-[transform,color] duration-300 motion-reduce:transition-none group-hover:translate-x-1 group-hover:text-white"
                    >
                      ↗
                    </span>
                  </IntentPrefetchLink>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
