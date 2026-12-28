export default function Loading() {
  return (
    <main className="portfolio-detail min-h-screen bg-[var(--portfolio-canvas)]">
      <div className="max-w-5xl mx-auto motion-safe:animate-pulse">
        <div className="flex gap-3">
          <div className="h-4 w-20 bg-neutral-900 rounded" />
          <div className="h-4 w-16 bg-neutral-900 rounded" />
        </div>
        <div className="h-9 bg-neutral-900 rounded mt-4 w-4/5" />
        <div className="h-4 bg-neutral-900 rounded mt-8 w-full" />
        <div className="h-4 bg-neutral-900 rounded mt-2 w-full" />
        <div className="h-4 bg-neutral-900 rounded mt-2 w-2/3" />
      </div>
    </main>
  );
}