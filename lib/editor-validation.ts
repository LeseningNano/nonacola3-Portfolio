// Keep client-side feedback and the API schemas on the same limits.
export const workLimits = {
  title: 200, category: 50, embedUrl: 2000, thumbnail: 2000,
  summary: 500, role: 200, tools: 200, description: 20000,
} as const;

export const postLimits = { title: 200, body: 50000, tag: 50 } as const;
export const settingsLimits = { mediaUrl: 2000, duration: 20, notice: 200, noticeHref: 500 } as const;

export function hasUploadingImage(markdown: string) {
  return /\]\(uploading:[a-z0-9]+-\d+\)/i.test(markdown);
}

export const uploadingImageMessage = "图片还在上传，请等待上传完成或移除占位内容。";
