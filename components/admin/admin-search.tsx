"use client";

import { useRef } from "react";
import { Search, X } from "lucide-react";

export function AdminSearch({ id, label, value, placeholder, onChange, resultCount }: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  resultCount?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const showCount = Boolean(value.trim()) && resultCount !== undefined;

  function clear() {
    onChange("");
    input.current?.focus();
  }

  return (
    <div className="flex h-[var(--ui-touch)] min-w-0 items-center gap-2 rounded-lg border border-admin-line-strong bg-admin-raised pl-3 text-admin-fg-3 transition-colors focus-within:border-admin-accent focus-within:bg-admin-panel focus-within:ring-2 focus-within:ring-admin-accent/25 sm:h-[var(--ui-field)]">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search aria-hidden="true" className="size-4 shrink-0" />
      <input
        ref={input}
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            clear();
          }
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-base text-admin-fg outline-none placeholder:text-admin-fg-3 placeholder-shown:pr-3 sm:text-[13px] [&::-webkit-search-cancel-button]:appearance-none"
      />
      <span role="status" className="shrink-0 text-xs tabular-nums empty:hidden">
        {showCount ? `${resultCount} 条` : null}
      </span>
      {value ? (
        <button
          type="button"
          aria-label="清空搜索"
          onClick={clear}
          className="grid h-full w-11 shrink-0 place-items-center rounded-md hover:bg-admin-selected hover:text-admin-fg focus-visible:outline-2 focus-visible:outline-admin-accent sm:w-8"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
