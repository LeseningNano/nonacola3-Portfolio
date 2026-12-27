import type { PostItem } from "@/lib/types";
import { hasUploadingImage, postLimits, uploadingImageMessage } from "@/lib/editor-validation";
import { getPostExcerpt, POST_EXCERPT_LENGTH } from "@/lib/post-excerpt";

export type PostKind = "short" | "article";
export type NewsFilter = "all" | "published" | "draft";

type PrismaAdminPost = Omit<PostItem, "createdAt"> & {
  createdAt: Date;
};

export type NewsListState = {
  posts: PostItem[];
  snapshot: PostItem[] | null;
  pendingId: string | null;
};

export type NewsListEvent =
  | { type: "toggle-start"; id: string }
  | { type: "remove-start"; id: string }
  | { type: "mutation-success"; post?: PostItem }
  | { type: "mutation-error" };

export type PostEditorFields = {
  title: string;
  body: string;
  tag: string;
  intendedPublished: boolean;
};

export type PostEditorActions = {
  secondary: { label: string; published: false };
  primary: { label: string; published: true };
};

export type PostEditorState = PostEditorFields & {
  kind: PostKind;
  baseline: PostEditorFields;
  pendingPublished?: boolean;
  status: "clean" | "dirty" | "saving" | "saved" | "error";
  error: string | null;
};

export type PostEditorEvent =
  | { type: "field"; field: "title" | "body" | "tag"; value: string }
  | { type: "merge"; post: PostItem; fields: PostEditorFields }
  | { type: "save-start"; published: boolean }
  | { type: "save-success"; post?: PostItem }
  | { type: "save-error"; message: string };

export type PostEditorValidation =
  | { ok: true }
  | { ok: false; field: "title" | "body" | "tag"; message: string };

export function serializeAdminPost(post: PrismaAdminPost): PostItem {
  return { ...post, createdAt: post.createdAt.toISOString() };
}

export function getPostKind(post: Pick<PostItem, "title">): PostKind {
  return post.title === null ? "short" : "article";
}

// A list row should show why a search matched, even at the end of a long post.
// Keep the full body out of repeated button names, tooltips and menus.
export function getAdminPostPreview(post: Pick<PostItem, "title" | "body">, query: string) {
  const term = query.trim().toLowerCase();
  const match = term ? post.body.toLowerCase().indexOf(term) : -1;
  let start = Math.max(0, match - 5);
  if (start > 0 && /[\uDC00-\uDFFF]/.test(post.body[start])) start--;
  const sample = post.body.slice(start, start + 512);
  const plain = sample.replace(/\s+/g, " ").trim();
  const excerpt = post.title === null ? plain : getPostExcerpt(sample, sample.length);
  const visible = match >= 0 && !excerpt.toLowerCase().includes(term) ? plain : excerpt;
  const short = Array.from(visible).slice(0, POST_EXCERPT_LENGTH).join("");
  const more = visible.length > short.length || start + sample.length < post.body.length;
  return (start > 0 ? "…" : "") + short + (more && !short.endsWith("…") ? "…" : "");
}

export function getPostEditorActions(published: boolean): PostEditorActions {
  return published
    ? {
        secondary: { label: "转为草稿", published: false },
        primary: { label: "保存更改", published: true },
      }
    : {
        secondary: { label: "保存草稿", published: false },
        primary: { label: "发布", published: true },
      };
}

export function createPostEditorState(kind: PostKind, post?: PostItem): PostEditorState {
  const fields: PostEditorFields = {
    title: post?.title ?? "",
    body: post?.body ?? "",
    tag: post?.tag ?? "",
    intendedPublished: post?.published ?? false,
  };

  return {
    kind,
    ...fields,
    baseline: { ...fields },
    status: "clean",
    error: null,
  };
}

export function validatePostEditor(state: PostEditorState): PostEditorValidation {
  if (state.kind === "article" && !state.title.trim()) {
    return { ok: false, field: "title", message: "标题不能为空" };
  }
  if (state.kind === "article" && state.title.trim().length > postLimits.title) {
    return { ok: false, field: "title", message: `标题最多 ${postLimits.title} 个字符` };
  }
  if (state.tag.trim().length > postLimits.tag) {
    return { ok: false, field: "tag", message: `标签最多 ${postLimits.tag} 个字符` };
  }
  if (!state.body.trim()) {
    return { ok: false, field: "body", message: "正文不能为空" };
  }
  if (state.body.trim().length > postLimits.body) {
    return { ok: false, field: "body", message: `正文最多 ${postLimits.body} 个字符` };
  }
  if (state.kind === "article" && hasUploadingImage(state.body)) {
    return { ok: false, field: "body", message: uploadingImageMessage };
  }
  return { ok: true };
}

export function confirmPostEditorNavigation(
  isDirty: boolean,
  confirmLeave: () => boolean,
) {
  return !isDirty || confirmLeave();
}

export function createPostPayload(
  state: PostEditorState,
  published: boolean,
): { title: string | null; body: string; tag: string | null; published: boolean } {
  return {
    title: state.kind === "short" ? null : state.title.trim(),
    body: state.body.trim(),
    tag: state.tag.trim() || null,
    published,
  };
}

export function createPostChanges(state: PostEditorState, published: boolean) {
  const payload = createPostPayload(state, published);
  return {
    ...(state.title !== state.baseline.title && { title: payload.title }),
    ...(state.body !== state.baseline.body && { body: payload.body }),
    ...(state.tag !== state.baseline.tag && { tag: payload.tag }),
    ...(published !== state.baseline.intendedPublished && { published }),
  };
}

export function reducePostEditorState(
  state: PostEditorState,
  event: PostEditorEvent,
): PostEditorState {
  if (event.type === "merge") {
    const latest = createPostEditorState(state.kind, event.post);
    const { title, body, tag } = event.fields;
    const dirty = title !== latest.title || body !== latest.body || tag !== latest.tag;
    return { ...latest, title, body, tag, status: dirty ? "dirty" : "clean" };
  }
  if (event.type === "field") {
    if (state.status === "saving") return state;
    return { ...state, [event.field]: event.value, status: "dirty", error: null };
  }

  if (event.type === "save-start") {
    return { ...state, pendingPublished: event.published, status: "saving", error: null };
  }

  if (event.type === "save-error") {
    return { ...state, pendingPublished: undefined, status: "error", error: event.message };
  }

  if (event.post) return { ...createPostEditorState(state.kind, event.post), status: "saved" };
  const baseline: PostEditorFields = {
    title: state.title,
    body: state.body,
    tag: state.tag,
    intendedPublished: state.pendingPublished ?? state.intendedPublished,
  };
  return { ...state, ...baseline, pendingPublished: undefined, baseline, status: "saved", error: null };
}

export function normalizeAdminPostTitle(title: string | null | undefined): string | null {
  return title == null ? null : title.trim();
}

export function filterAdminPosts(
  posts: PostItem[],
  filter: NewsFilter,
  query: string,
): PostItem[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  return posts.filter((post) => {
    if (filter === "published" && post.published !== true) return false;
    if (filter === "draft" && post.published !== false) return false;
    if (!normalizedQuery) return true;

    return [post.title, post.body, post.tag].some((value) =>
      value?.toLocaleLowerCase().includes(normalizedQuery),
    );
  });
}

export function reduceNewsListState(
  state: NewsListState,
  event: NewsListEvent,
): NewsListState {
  if (event.type === "mutation-success") {
    const saved = event.post;
    const posts = saved ? state.posts.map((post) => post.id === saved.id ? saved : post) : state.posts;
    return { posts, snapshot: null, pendingId: null };
  }

  if (event.type === "mutation-error") {
    return state.snapshot
      ? { posts: state.snapshot, snapshot: null, pendingId: null }
      : { ...state, pendingId: null };
  }

  if (state.pendingId !== null) return state;

  if (event.type === "toggle-start") {
    const target = state.posts.find((post) => post.id === event.id);
    if (!target) return state;
    return {
      posts: state.posts.map((post) =>
        post.id === event.id ? { ...post, published: !post.published } : post,
      ),
      snapshot: state.posts,
      pendingId: event.id,
    };
  }

  if (!state.posts.some((post) => post.id === event.id)) return state;
  return {
    posts: state.posts.filter((post) => post.id !== event.id),
    snapshot: state.posts,
    pendingId: event.id,
  };
}
