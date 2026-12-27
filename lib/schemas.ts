import { z } from "zod";
import { postLimits, settingsLimits, workLimits } from "@/lib/editor-validation";
import { validateReorderItems } from "@/lib/admin-works";
import { normalizeSiteNoticeHref } from "@/lib/site-notice";

export const videoCreateSchema = z.object({
  title: z.string().min(1).max(workLimits.title),
  category: z.string().min(1).max(workLimits.category),
  embedUrl: z.string().min(1).max(workLimits.embedUrl),
  description: z.string().max(workLimits.description).nullish(),
  summary: z.string().max(workLimits.summary).nullish(),
  role: z.string().max(workLimits.role).nullish(),
  tools: z.string().max(workLimits.tools).nullish(),
  thumbnail: z.string().max(workLimits.thumbnail).nullish(),
  featured: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v))).nullish(),
});

const videoChanges = videoCreateSchema.partial();
export const videoUpdateSchema = videoChanges.extend({
  expected: videoChanges.strict().optional(),
});

const postFields = {
  title: z.string().max(postLimits.title).nullish(),
  body: z.string().min(1).max(postLimits.body),
  tag: z.string().max(postLimits.tag).nullish(),
  published: z.boolean().optional(),
};

export const postMutateSchema = z.object(postFields);

export const postUpdateSchema = z.object({
  ...postFields, body: postFields.body.optional(),
  expected: postMutateSchema.partial().strict().optional(),
}).refine((post) => post.title !== undefined || post.body !== undefined || post.tag !== undefined,
  "没有可保存的内容变更");

export const postVisibilitySchema = z.object({ published: z.boolean() }).strict();

// Compare a complete, normalized snapshot. Partial snapshots would let an old
// tab overwrite fields whose earlier values the client did not provide.
const mediaAddress = z.string().max(settingsLimits.mediaUrl);
const videoType = z.enum(["url", "upload"]);

export const showreelMutateSchema = z.object({
  expected: z.object({
    url: mediaAddress, videoType, posterUrl: mediaAddress, duration: z.string().max(settingsLimits.duration),
  }).strict().optional(),
  showreelUrl: mediaAddress,
  videoType: videoType.optional(),
  posterUrl: z.string().trim().max(settingsLimits.mediaUrl).nullable().optional(),
  duration: z.string().trim().max(settingsLimits.duration).nullable().optional(),
});

export const siteNoticeMutateSchema = z.object({
  expected: z.object({
    enabled: z.boolean(), text: z.string().max(settingsLimits.notice), href: z.string().max(settingsLimits.noticeHref),
  }).strict().optional(),
  enabled: z.boolean(),
  text: z.string().trim().max(settingsLimits.notice),
  href: z.string().trim().max(settingsLimits.noticeHref).refine((href) => normalizeSiteNoticeHref(href) !== null, "Invalid notice link"),
}).refine((notice) => !notice.enabled || notice.text.length > 0, { path: ["text"], message: "Enabled notice requires text" });

export const heroMutateSchema = z.object({
  expected: z.object({ videoUrl: mediaAddress, posterUrl: mediaAddress }).strict().optional(),
  blobUrl: z.string().min(1).max(settingsLimits.mediaUrl),
  posterUrl: z.string().max(settingsLimits.mediaUrl).nullable().optional(),
});

export const mediaDeleteSchema = z.object({
  url: z.string().url(),
});

const orderItems = z.array(z.object({
  id: z.string().min(1),
  order: z.number().int().min(0),
  featured: z.boolean(),
}).strict()).min(1).max(1000).superRefine((items, context) => {
  const result = validateReorderItems(items);
  if (!result.ok) context.addIssue({ code: "custom", message: result.error });
});

export const reorderSchema = z.object({
  items: orderItems,
  previous: orderItems.optional(),
}).strict().refine(({ items, previous }) => {
  if (!previous) return true;
  const ids = new Set(previous.map(({ id }) => id));
  return items.length === previous.length && items.every(({ id }) => ids.has(id));
}, "排序前后的作品必须一致");
