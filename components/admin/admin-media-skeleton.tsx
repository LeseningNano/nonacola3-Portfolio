export function AdminMediaSkeleton() {
  return (
    <div role="status" aria-label="正在加载媒体库" aria-live="polite" className="grid animate-pulse grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4 motion-reduce:animate-none">
      {Array.from({ length: 6 }, (_, index) => (
        <article key={index} aria-hidden="true" className="admin-surface min-w-0 overflow-hidden">
          <div className="aspect-video bg-admin-raised" />
          <div className="space-y-2 p-3">
            <div className="flex justify-between gap-2">
              <div className="h-3 w-3/5 rounded-sm bg-admin-raised" />
              <div className="h-3 w-10 rounded-sm bg-admin-raised/70" />
            </div>
            <div className="h-[var(--ui-control)] w-2/5 max-sm:h-[var(--ui-touch)] rounded-sm bg-admin-raised/70" />
          </div>
        </article>
      ))}
    </div>
  );
}
