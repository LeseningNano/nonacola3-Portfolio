// Include the previous server values only for fields this request changes.
// The rest of a long article (or a changed sort order) does not travel along.
export function createEditPayload<T extends object>(changes: T, original: object) {
  const expected = Object.fromEntries(
    Object.entries(original).filter(([field]) => Object.hasOwn(changes, field)),
  );
  return { ...changes, expected };
}

type EditorValues = Record<string, string | number | boolean>;

export function editorConflicts<T extends EditorValues>(base: T, mine: T, latest: T) {
  return Object.keys(base).filter((field) =>
    mine[field] !== base[field] && latest[field] !== base[field] && mine[field] !== latest[field],
  );
}

export function mergeEditorValues<T extends EditorValues>(
  base: T,
  mine: T,
  latest: T,
  useLatest: ReadonlySet<string>,
): T {
  const next = { ...latest };
  for (const field of Object.keys(base) as (keyof T & string)[]) {
    if (mine[field] !== base[field] && !useLatest.has(field)) next[field] = mine[field];
  }
  return next;
}

// Keep the entire text selectable, but mark the start of a difference even if
// it is thousands of characters into a Markdown document.
export function compareEditorText(value: string, other: string) {
  const left = Array.from(value);
  const right = Array.from(other);
  let start = 0;
  while (start < left.length && left[start] === right[start]) start++;
  let end = left.length;
  let otherEnd = right.length;
  while (end > start && otherEnd > start && left[end - 1] === right[otherEnd - 1]) {
    end--;
    otherEnd--;
  }
  const stop = Math.min(end, start + 32);
  return {
    before: left.slice(0, start).join(""),
    changed: left.slice(start, stop).join(""),
    after: left.slice(stop).join(""),
  };
}
