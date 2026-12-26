type StrokeProps = {
  d: string;
  start: number;
  duration: number;
  width?: number;
};

// 每次落笔单独计时。归一化路径长度，标题缩放时保持相同的书写节奏。
function Stroke({ d, start, duration, width }: StrokeProps) {
  return (
    <path
      d={d}
      pathLength={1}
      strokeWidth={width}
      style={{ animationDelay: `${start}ms`, animationDuration: `${duration}ms` }}
    />
  );
}

export function IdScribble({ compact }: { compact: boolean }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="hud-id-ink pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox="0 0 500 97"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Stroke
        start={850} duration={360} width={5.8}
        d="M-6 64 Q85 59 188 47 C278 37 410 23 467 25
           C479 26 432 33 406 37 C292 55 142 65 39 82
           C20 85 9 87 13 83 C42 66 168 38 232 33 Q256 31 243 37"
      />
      <Stroke
        start={1190} duration={280} width={4.2}
        d="M243 37 C197 54 73 65 -1 72 C99 53 384 40 506 36
           C527 36 492 43 461 46 Q282 58 151 79"
      />
      <Stroke start={1460} duration={115} width={2.4} d="M151 79 C219 60 380 44 455 53" />
      <g className={compact ? "hud-id-note hud-id-note-compact" : "hud-id-note"}>
        <Stroke start={1710} duration={190} d="M487 7 Q521 -33 588 -50" />
        <Stroke start={1890} duration={100} d="M567 -58 Q583 -54 591 -51 L577 -35" />
        <Stroke start={2050} duration={165} width={6} d="M632 -78 C639 -100 681 -93 663 -73 C651 -62 643 -66 644 -50" />
        <Stroke start={2250} duration={45} width={8} d="M642 -36 l-.7 2" />
        <Stroke
          start={2380} duration={300} width={4.2}
          d="M659 -116 C625 -117 599 -78 606 -42 C613 -4 662 1 688 -30
             C719 -69 698 -119 651 -109 Q627 -105 619 -87"
        />
      </g>
    </svg>
  );
}
