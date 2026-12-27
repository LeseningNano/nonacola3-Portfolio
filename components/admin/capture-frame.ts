// Preview playback never needs CORS. Only create a readable video for the single
// frame requested by the user, then release it and its pending byte ranges.
export async function drawPosterFrame(
  canvas: CanvasRenderingContext2D,
  stage: HTMLVideoElement,
  libraryKey: string | undefined,
  signal: AbortSignal,
) {
  const draw = (source: HTMLVideoElement) => canvas.drawImage(source, 0, 0, canvas.canvas.width, canvas.canvas.height);
  if (new URL(stage.currentSrc).origin === window.location.origin) {
    draw(stage);
    return;
  }
  const position = stage.currentTime;
  const frame = document.createElement("video");
  frame.muted = true;
  frame.playsInline = true;
  frame.preload = "metadata";
  if (!libraryKey) frame.crossOrigin = "anonymous";
  try {
    await new Promise<void>((resolve, reject) => {
      const done = (error?: Error) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
        frame.onloadedmetadata = frame.onloadeddata = frame.onseeked = frame.onerror = null;
        if (error) reject(error);
        else resolve();
      };
      const cancel = () => done(new Error("截帧已取消"));
      const timer = setTimeout(() => done(new Error("视频帧加载超时，请重试或手动选择封面。")), 20000);
      if (signal.aborted) return cancel();
      signal.addEventListener("abort", cancel, { once: true });
      frame.onloadedmetadata = () => { frame.currentTime = position; };
      frame.onloadeddata = frame.onseeked = () => {
        if (!frame.seeking && frame.readyState >= 2) done();
      };
      frame.onerror = () => done(new Error(libraryKey
        ? "暂时无法读取媒体库视频，请重试或手动选择封面。"
        : "无法读取外部视频的画面，请检查跨域设置或手动选择封面。"));
      frame.src = libraryKey ? "/api/media/frame-source?key=" + encodeURIComponent(libraryKey) : stage.currentSrc;
    });
    if (!signal.aborted) draw(frame);
  } finally {
    frame.removeAttribute("src");
    frame.load();
  }
}
