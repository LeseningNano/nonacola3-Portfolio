"use client";

import {
  memo, useDeferredValue, useEffect, useId, useRef, useState,
  type ClipboardEvent, type DragEvent, type TextareaHTMLAttributes,
} from "react";
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Minus, Link as LinkIcon, Image as ImageIcon,
  Video, Code, Code2, Eye, EyeOff, HelpCircle, FolderOpen, X,
} from "lucide-react";
import { MarkdownBody } from "./markdown-body";
import { useToast } from "./toast";
import { MediaPickerDialog, uploadMediaFile } from "./admin/media-picker";
import { useOptionalAdminWorkbench } from "./admin/admin-workbench-context";
import {
  createUploadPlaceholder,
  getBlockInsertion,
  toggleLineFormat,
  type LineFormat,
  pickPastedImages,
  previewMarkdown,
  replaceUploadPlaceholder,
} from "@/lib/markdown-editor";

type InsertKind = "link" | "image" | "video" | null;
type EditorAction = (ta: HTMLTextAreaElement) => void;
const PreviewBody = memo(MarkdownBody);

export function MarkdownEditor({
  value,
  onChange,
  textareaProps,
}: {
  value: string;
  onChange: (v: string) => void;
  textareaProps?: TextareaHTMLAttributes<HTMLTextAreaElement>;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const insertUrlRef = useRef<HTMLInputElement>(null);
  const uploadsRef = useRef(new Map<string, AbortController>());
  const refreshInventory = useOptionalAdminWorkbench()?.refreshMediaInventory;
  const previewValue = useDeferredValue(value);
  const [wide, setWide] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const helpId = useId();
  const [showPreview, setShowPreview] = useState(false);
  const [insertKind, setInsertKind] = useState<InsertKind>(null);
  const [insertUrl, setInsertUrl] = useState("");
  const [insertText, setInsertText] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const { error: toastError } = useToast();

  // Keep the textarea mounted when previewing to preserve its native undo stack.
  const lastSelectionRef = useRef<[number, number]>([0, 0]);
  const pendingActionRef = useRef<EditorAction | null>(null);
  // 异步上传完成时要基于最新内容替换占位
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
    for (const [token, controller] of uploadsRef.current) {
      if (!value.includes(token)) controller.abort();
    }
  }, [value]);

  useEffect(() => {
    const surface = surfaceRef.current;
    const uploads = uploadsRef.current;
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 736));
    if (surface) observer.observe(surface);
    return () => {
      observer.disconnect();
      for (const controller of uploads.values()) controller.abort();
      uploads.clear();
    };
  }, []);

  useEffect(() => {
    if (insertKind) insertUrlRef.current?.focus();
  }, [insertKind]);

  function changeValue(next: string) {
    valueRef.current = next;
    onChange(next);
  }

  function rememberSelection() {
    const ta = ref.current;
    if (ta) lastSelectionRef.current = [ta.selectionStart, ta.selectionEnd];
  }

  function runInEditor(action: EditorAction) {
    const ta = ref.current;
    if (!showPreview && ta) {
      action(ta);
      return;
    }
    pendingActionRef.current = action;
    setShowPreview(false);
  }

  useEffect(() => {
    if (showPreview) return;
    const action = pendingActionRef.current;
    const ta = ref.current;
    if (!action || !ta) return;
    pendingActionRef.current = null;
    const [start, end] = lastSelectionRef.current;
    ta.focus();
    ta.setSelectionRange(start, end);
    action(ta);
  }, [showPreview]);

  // 走浏览器原生的 insertText，编辑会进入 textarea 自己的撤销栈，Ctrl+Z 可以撤销；
  // 不支持时退回直接改值（不可撤销，但内容正确）
  function replaceRange(ta: HTMLTextAreaElement, start: number, end: number, text: string, select?: [number, number]) {
    ta.focus();
    ta.setSelectionRange(start, end);
    const inserted = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
    if (!inserted) changeValue(ta.value.slice(0, start) + text + ta.value.slice(end));
    const [selStart, selEnd] = select ?? [start + text.length, start + text.length];
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(selStart, selEnd);
      rememberSelection();
    });
  }

  function apply(wrap: [string, string], placeholder = "") {
    runInEditor((ta) => {
      const { selectionStart: s, selectionEnd: e } = ta;
      const insert = ta.value.slice(s, e) || placeholder;
      const from = s + wrap[0].length;
      replaceRange(ta, s, e, wrap[0] + insert + wrap[1], [from, from + insert.length]);
    });
  }

  // 标题 / 列表 / 引用：作用于选中的每一行，再点一次取消（规则见 lib/markdown-editor.ts）
  function formatLines(kind: LineFormat) {
    runInEditor((ta) => {
      const { from, to, text, selection } = toggleLineFormat(ta.value, ta.selectionStart, ta.selectionEnd, kind);
      replaceRange(ta, from, to, text, selection);
    });
  }

  // 图片 / 视频 / 代码块单独成段，前后自动补空行
  function insertBlock(block: string) {
    runInEditor((ta) => {
      const { selectionStart: s, selectionEnd: e } = ta;
      const { text, cursor } = getBlockInsertion(ta.value, s, e, block);
      replaceRange(ta, s, e, text, [cursor, cursor]);
    });
  }

  function openInsert(kind: Exclude<InsertKind, null>) {
    if (!showPreview) rememberSelection();
    const ta = ref.current;
    const [s, e] = !showPreview && ta ? [ta.selectionStart, ta.selectionEnd] : lastSelectionRef.current;
    setShowHelp(false);
    setInsertText(value.slice(s, e));
    setInsertUrl("");
    setInsertKind(kind);
  }

  function closeInsert() {
    setInsertKind(null);
    setInsertUrl("");
    setInsertText("");
    if (!showPreview) ref.current?.focus();
  }

  function confirmInsert() {
    if (!insertKind) return;
    const url = insertUrl.trim();
    if (!url) return;
    if (insertKind === "link") {
      const md = `[${insertText.trim() || "链接文字"}](${url})`;
      runInEditor((ta) => replaceRange(ta, ta.selectionStart, ta.selectionEnd, md));
    } else if (insertKind === "image") {
      insertBlock(`![${insertText.trim()}](${url})`);
    } else {
      insertBlock(`<video controls src="${url}"></video>`);
    }
    closeInsert();
  }

  // 粘贴 / 拖入图片：先插占位，各自上传完成后替换成图片；失败则移除占位并提示
  function uploadImages(files: File[]) {
    const uploads = files.map((file) => ({ file, ...createUploadPlaceholder(file.name) }));
    // 一次粘贴多张：只隔一个换行，落在同一段里成为图组（左右并排）
    insertBlock(uploads.map((upload) => upload.markdown).join("\n"));

    void Promise.all(uploads.map(async ({ token, file }) => {
      const controller = new AbortController();
      uploadsRef.current.set(token, controller);
      let replacement: string | null = null;
      try {
        const url = await uploadMediaFile(file, "image", undefined, () => {}, { signal: controller.signal });
        replacement = `![](${url})`;
      } catch {
        if (!controller.signal.aborted) toastError(`图片上传失败：${file.name}`);
      } finally {
        uploadsRef.current.delete(token);
      }
      if (controller.signal.aborted) return false;
      const next = replaceUploadPlaceholder(valueRef.current, token, replacement);
      if (next !== valueRef.current) changeValue(next);
      return Boolean(replacement);
    })).then((results) => {
      if (results.some(Boolean)) void refreshInventory?.({ silent: true });
    });
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const images = pickPastedImages(Array.from(event.clipboardData.files));
    if (images.length === 0) return;
    event.preventDefault();
    uploadImages(images);
  }

  function handleDragOver(event: DragEvent<HTMLTextAreaElement>) {
    if (event.dataTransfer.types.includes("Files")) event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLTextAreaElement>) {
    const images = pickPastedImages(Array.from(event.dataTransfer.files));
    if (images.length === 0) return;
    event.preventDefault();
    uploadImages(images);
  }

  return (
    <div ref={surfaceRef} data-markdown-editor className="@container/editor min-w-0 rounded-lg border border-admin-line-strong bg-admin-raised focus-within:border-admin-accent">
      {/* 工具栏 */}
      <div role="group" aria-label="Markdown 工具栏" className="grid grid-cols-8 items-center gap-0.5 rounded-t-lg border-b border-admin-line bg-admin-panel p-1 @2xl/editor:flex @2xl/editor:gap-1 @2xl/editor:px-2 @2xl/editor:py-1.5">
        <ToolbarBtn icon={Heading2} title="二级标题（再点取消）" onClick={() => formatLines("h2")} />
        <ToolbarBtn icon={Heading3} title="三级标题（再点取消）" onClick={() => formatLines("h3")} />
        <ToolbarDivider />
        <ToolbarBtn icon={Bold} title="加粗 **文字**" onClick={() => apply(["**", "**"], "加粗文字")} />
        <ToolbarBtn icon={Italic} title="斜体 *文字*" onClick={() => apply(["*", "*"], "斜体文字")} />
        <ToolbarDivider />
        <ToolbarBtn icon={List} title="无序列表（可多选行，再点取消）" onClick={() => formatLines("ul")} />
        <ToolbarBtn icon={ListOrdered} title="有序列表（可多选行，再点取消）" onClick={() => formatLines("ol")} />
        <ToolbarBtn icon={Quote} title="引用（可多选行，再点取消）" onClick={() => formatLines("quote")} />
        <ToolbarDivider />
        <ToolbarBtn icon={LinkIcon} title="链接" onClick={() => openInsert("link")} />
        <ToolbarBtn icon={ImageIcon} title="图片（也可以直接粘贴或拖入）" onClick={() => openInsert("image")} />
        <ToolbarBtn icon={Video} title="视频" onClick={() => openInsert("video")} />
        <ToolbarDivider />
        <ToolbarBtn icon={Code} title="行内代码" onClick={() => apply(["`", "`"], "代码")} />
        <ToolbarBtn icon={Code2} title="代码块" onClick={() => insertBlock("```\n代码\n```")} />
        <ToolbarBtn icon={Minus} title="分隔线" onClick={() => insertBlock("---")} />
        <div aria-hidden="true" className="hidden flex-1 @2xl/editor:block" />
        <button
          type="button"
          title={showPreview ? "返回编辑" : "预览全文"}
          data-markdown-toggle
          aria-pressed={showPreview}
          onClick={() => {
            if (!showPreview) rememberSelection();
            setShowPreview((v) => !v);
          }}
          className="col-span-2 flex h-[var(--ui-touch)] min-w-0 items-center justify-center gap-1 rounded-lg admin-compact whitespace-nowrap text-admin-fg-2 transition-colors hover:bg-admin-selected hover:text-admin-fg aria-pressed:bg-admin-selected aria-pressed:text-admin-selected-fg @2xl/editor:h-8 @2xl/editor:px-2"
        >
          {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showPreview ? "编辑" : "预览"}
        </button>
        <button
          type="button"
          title="语法速查"
          aria-label="语法速查"
          aria-controls={showHelp ? helpId : undefined}
          aria-expanded={showHelp}
          onKeyDown={(event) => { if (event.key === "Escape") setShowHelp(false); }}
          onClick={() => setShowHelp((v) => !v)}
          className={toolbarButtonClass}
        >
          <HelpCircle className="size-4" />
        </button>
      </div>

      {/* 语法速查 */}
      {showHelp && (
        <div id={helpId} className="space-y-1 border-b border-admin-line bg-admin-panel px-3 py-3 font-admin-mono text-xs leading-5 wrap-anywhere text-admin-fg-2">
          <div><span className="text-admin-fg-3">标题：</span>## 小标题 / ### 小节标题</div>
          <div><span className="text-admin-fg-3">强调：</span><b>**加粗**</b> / <i>*斜体*</i> / `行内代码`</div>
          <div><span className="text-admin-fg-3">列表：</span>- 项目一 / 1. 有序项</div>
          <div><span className="text-admin-fg-3">链接：</span>[文字](https://链接URL)</div>
          <div><span className="text-admin-fg-3">图片：</span>![描述](https://图片URL)，也可以直接粘贴或拖入图片</div>
          <div><span className="text-admin-fg-3">图组：</span>两张图片上下相邻、中间不空行，就会左右并排（手机上仍上下排）</div>
          <div><span className="text-admin-fg-3">视频：</span>&lt;video controls src=&quot;https://视频URL.mp4&quot;&gt;&lt;/video&gt;</div>
          <div><span className="text-admin-fg-3">代码块：</span>``` 包裹多行代码</div>
          <div className="text-admin-fg">Ctrl / ⌘ + B 加粗 · I 斜体 · K 插入链接</div>
          <div><span className="text-admin-fg-3">引用：</span>&gt; 引用文字</div>
          <div><span className="text-admin-fg-3">分隔线：</span>---</div>
        </div>
      )}

      {/* 插入面板：链接/图片/视频 */}
      {insertKind && (
        <div
          role="group"
          aria-label="插入内容"
          className="@container space-y-2 border-b border-admin-line bg-admin-panel px-3 py-2.5"
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || pickerOpen) return;
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              closeInsert();
            } else if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              confirmInsert();
            }
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-admin-fg-2">
              {insertKind === "link" && "插入链接"}
              {insertKind === "image" && "插入图片"}
              {insertKind === "video" && "插入视频"}
            </span>
            <button
              type="button"
              onClick={closeInsert}
              aria-label="取消插入"
              className="grid size-8 place-items-center max-sm:size-[var(--ui-touch)] rounded-lg text-admin-fg-3 hover:bg-admin-raised hover:text-admin-fg"
            >
              <X className="size-4" />
            </button>
          </div>
          {insertKind !== "video" && (
            <input
              type="text"
              aria-label={insertKind === "link" ? "链接文字" : "图片描述"}
              value={insertText}
              onChange={(e) => setInsertText(e.target.value)}
              placeholder={insertKind === "link" ? "链接文字（可留空，用选中文本）" : "图片描述（可留空）"}
              className="h-[var(--ui-touch)] w-full bg-admin-raised sm:h-9 border border-admin-line-strong rounded-lg px-3 py-1.5 text-sm text-admin-fg focus:outline-none focus:border-admin-accent"
            />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <input
              ref={insertUrlRef}
              type="url"
              aria-label="插入地址"
              value={insertUrl}
              onChange={(e) => setInsertUrl(e.target.value)}
              placeholder={insertKind === "link" ? "粘贴 URL…" : "粘贴 URL，或从媒体库选择…"}
              className="h-[var(--ui-touch)] min-w-0 basis-full @sm:flex-1 sm:h-9 bg-admin-raised border border-admin-line-strong rounded-lg px-3 py-1.5 text-sm text-admin-fg focus:outline-none focus:border-admin-accent"
            />
            {(insertKind === "image" || insertKind === "video") && (
              // 从媒体库挑已上传的文件，弹窗里也能上传新文件，避免重复上传
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex h-[var(--ui-touch)] sm:h-9 items-center gap-1 px-3 py-1.5 admin-compact border border-admin-line-strong hover:border-admin-fg-2 text-admin-fg-2 hover:text-admin-fg rounded-lg transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                媒体库
              </button>
            )}
            <button
              type="button"
              onClick={confirmInsert}
              disabled={!insertUrl.trim()}
              className="h-[var(--ui-touch)] sm:h-9 px-3 py-1.5 admin-compact bg-admin-accent text-admin-accent-fg hover:brightness-110 rounded-lg transition-colors disabled:opacity-50"
            >
              插入
            </button>
          </div>
        </div>
      )}

      {(insertKind === "image" || insertKind === "video") && (
        <MediaPickerDialog
          kind={insertKind}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          value={insertUrl}
          onSelect={(url) => {
            setInsertUrl(url);
            setPickerOpen(false);
          }}
        />
      )}

      <div className={wide && !showPreview ? "grid min-w-0 grid-cols-2" : "min-w-0"}>
        <textarea
          {...textareaProps}
          ref={ref}
          hidden={showPreview}
          value={value}
          onChange={(event) => changeValue(event.target.value)}
          onSelect={rememberSelection}
          onPaste={handlePaste}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          aria-keyshortcuts="Control+B Meta+B Control+I Meta+I Control+K Meta+K"
          onKeyDown={(event) => {
            textareaProps?.onKeyDown?.(event);
            if (event.defaultPrevented || event.nativeEvent.isComposing || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
            const key = event.key.toLowerCase();
            if (!["b", "i", "k"].includes(key)) return;
            event.preventDefault();
            if (key === "k") openInsert("link");
            else if (key === "b") apply(["**", "**"], "加粗文字");
            else apply(["*", "*"], "斜体文字");
          }}
          className={`min-h-60 w-full min-w-0 resize-y rounded-b-lg bg-admin-raised px-3 py-3 align-top font-admin-mono text-sm leading-6 text-admin-fg focus:outline-none ${textareaProps?.className ?? ""}`}
        />
        {(wide || showPreview) && (
          <section
            aria-label="实时预览"
            aria-busy={previewValue !== value}
            className={`min-h-60 min-w-0 rounded-b-lg bg-[#0d0d10] p-4 text-white [overflow-wrap:anywhere] sm:p-5 ${showPreview ? "overflow-x-auto" : "max-h-[70vh] overflow-auto border-l border-admin-line"}`}
          >
            <h3 className="mb-3 font-admin-mono text-xs text-neutral-400">实时预览</h3>
            {previewValue.trim() ? <PreviewBody content={previewMarkdown(previewValue)} /> : <p className="text-sm text-neutral-400">尚无内容可预览。</p>}
          </section>
        )}
      </div>
    </div>
  );
}

const toolbarButtonClass =
  "flex h-[var(--ui-touch)] min-w-0 items-center justify-center rounded-lg text-admin-fg-2 transition-colors hover:bg-admin-raised hover:text-admin-fg focus-visible:outline-2 focus-visible:outline-admin-accent aria-expanded:bg-admin-selected aria-expanded:text-admin-selected-fg @2xl/editor:size-8";

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-admin-line @2xl/editor:block" />;
}

function ToolbarBtn({
  icon: Icon,
  title,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={toolbarButtonClass}
    >
      <Icon className="size-4" />
    </button>
  );
}
