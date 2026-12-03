// /works 索引页专用轻量文案字典。只包含固定界面文案；
// 作品标题、分类、摘要、Role/Tools 的值来自数据库，永远不进这里。

export type WorksLocale = "en" | "zh-CN";

export const DEFAULT_WORKS_LOCALE: WorksLocale = "en";

export const WORKS_LOCALE_STORAGE_KEY = "portfolio-works-locale";

export const WORKS_COPY = {
  en: {
    language: { english: "EN", chinese: "中文", label: "Language" },
    showreel: {
      label: "SHOWREEL 2026",
      title: "Motion Design / PV / Compositing / 3D",
      description: "A collection of motion design, PV and visual experiments.",
      frameTitle: "Showreel 2026",
      playLabel: "Play Showreel 2026",
    },
    selected: {
      description: "A selection of projects that represent my motion design workflow.",
      roleLabel: "Role",
      toolsLabel: "Tools",
      labelSeparator: ": ",
      viewCaseStudy: "View Case Study",
      linkLabel: (title: string) => `View case study: ${title}`,
      previousLabel: "Previous work",
      nextLabel: "Next work",
      jumpLabel: (index: number, title: string) => `Show work ${index}: ${title}`,
    },
    archive: { empty: "Work is currently being updated." },
    contact: { eyebrow: "AVAILABLE FOR OPPORTUNITIES", heading: "Let's work together." },
  },
  "zh-CN": {
    language: { english: "EN", chinese: "中文", label: "语言" },
    showreel: {
      label: "作品集锦 2026",
      title: "动效设计 / PV / 合成 / 3D",
      description: "动效设计、PV 与视觉实验作品合集。",
      frameTitle: "2026 作品集锦",
      playLabel: "播放 2026 作品集锦",
    },
    selected: {
      description: "展示个人动效设计流程与能力的代表项目。",
      roleLabel: "职责",
      toolsLabel: "工具",
      labelSeparator: "：",
      viewCaseStudy: "查看项目详情",
      linkLabel: (title: string) => `查看项目详情：${title}`,
      previousLabel: "上一个作品",
      nextLabel: "下一个作品",
      jumpLabel: (index: number, title: string) => `显示第 ${index} 个作品：${title}`,
    },
    archive: { empty: "作品正在更新中。" },
    contact: { eyebrow: "可接受工作机会", heading: "期待与你合作。" },
  },
} as const;

export type WorksCopy = (typeof WORKS_COPY)[WorksLocale];

export function isWorksLocale(value: unknown): value is WorksLocale {
  return value === "en" || value === "zh-CN";
}

export function getWorksCopy(locale: WorksLocale): WorksCopy {
  return WORKS_COPY[locale];
}
