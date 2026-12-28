export function WorkDetailMetadata({ role, tools }: { role: string | null; tools: string | null }) {
  const visibleRole = role?.trim();
  const visibleTools = tools?.trim();
  if (!visibleRole && !visibleTools) return null;

  return (
    <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-portfolio-line pt-6 text-sm sm:grid-cols-2">
      {visibleRole && (
        <div>
          <dt className="text-xs tracking-[0.18em] text-portfolio-muted">负责内容</dt>
          <dd className="mt-1 wrap-anywhere text-neutral-300">{visibleRole}</dd>
        </div>
      )}
      {visibleTools && (
        <div>
          <dt className="text-xs tracking-[0.18em] text-portfolio-muted">使用工具</dt>
          <dd className="mt-1 wrap-anywhere text-neutral-300">{visibleTools}</dd>
        </div>
      )}
    </dl>
  );
}
