import Link from "next/link";

export default function NotFound() {
  return (
    <main className="portfolio-detail flex min-h-screen items-center justify-center bg-[var(--portfolio-canvas)]">
      <div className="min-w-0 max-w-md text-center wrap-anywhere">
        <h1
          className="text-4xl md:text-5xl font-normal tracking-tight text-white mb-4"
          style={{ fontFamily: "var(--font-bitcount)" }}
        >
          404.
        </h1>
        <p className="text-neutral-400 mb-8">找不到这个页面，可能已被移动或删除。</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="portfolio-action border-neutral-400"
          >
            返回首页
          </Link>
          <Link
            href="/works"
            className="portfolio-action"
          >
            浏览作品
          </Link>
        </div>
      </div>
    </main>
  );
}
