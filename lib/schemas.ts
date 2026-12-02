import { z } from "zod";
import { validateReorderItems } from "@/lib/admin-works";
import { normalizeSiteNoticeHref } from "@/lib/site-notice";

export const videoCreateSchema = z.object({
  title: z.string().min(1).max(200),
  category: z.string().min(1).max(50),
  embedUrl: z.string().min(1).max(2000),
  description: z.string().max(20000).nullish(),
  summary: z.string().max(500).nullish(),
  role: z.string().max(200).nullish(),
  tools: z.string().max(200).nullish(),
  thumbnail: z.string().max(2000).nullish(),
  featured: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v))).nullish(),
});

export const videoUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  category: z.string().min(1).max(50).optional(),
  embedUrl: z.string().min(1).max(2000).optional(),
  description: z.string().max(20000).nullish(),
  summary: z.string().max(500).nullish(),
  role: z.string().max(200).nullish(),
  tools: z.string().max(200).nullish(),
  thumbnail: z.string().max(2000).nullish(),
  featured: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v))).nullish(),
});

export const postMutateSchema = z.object({
  title: z.string().max(200).nullish(),
  body: z.string().min(1).max(50000),
  tag: z.string().max(50).nullish(),
  published: z.boolean().optional(),
});

export const showreelMutateSchema = z.object({
  showreelUrl: z.string().max(2000),
  videoType: z.enum(["url", "upload"]).optional(),
  posterUrl: z.string().trim().max(2000).nullable().optional(),
  duration: z.string().trim().max(20).nullable().optional(),
});

export const siteNoticeMutateSchema = z.object({
  enabled: z.boolean(),
  text: z.string().trim().max(200),
  href: z.string().trim().max(500).refine((href) => normalizeSiteNoticeHref(href) !== null, "Invalid notice link"),
}).refine((notice) => !notice.enabled || notice.text.length > 0, { path: ["text"], message: "Enabled notice requires text" });

export const heroMutateSchema = z.object({
  blobUrl: z.string().min(1).max(2000),
  posterUrl: z.string().max(2000).nullable().optional(),
});

export const mediaDeleteSchema = z.object({
  url: z.string().url(),
});

export const reorderSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        order: z.number().int().min(0),
        featured: z.boolean(),
      }).strict()
    )
    .min(1)
    .max(1000)
    .superRefine((items, context) => {
      const result = validateReorderItems(items);
      if (!result.ok) {
        context.addIssue({ code: "custom", message: result.error });
      }
    }),
}).strict();
