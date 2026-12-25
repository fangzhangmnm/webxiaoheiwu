// 公式预览：画那一小块。源码模式里什么时候该画由主包的 preview-host.ts 定，所见即所得里由 edit.ts 定。created 2026-12-24 by Claude Code（会话 wxhw-md6；工单 ai-docs/workorders/markdown-epoch.md 第 6 刀）
//   住在 dist/markdown-view-<hash>.mjs 里（编译和 KaTeX 的用法都在那边），主包只准 import type。
//   写到一半的公式大多画不出来，所以：
//     · 先把没关的括号、环境、还缺的那一格补上再画；还画不出，就留着上一次画得出的样子。
//     · 错在哪停一会儿没再改才说（WHY_DELAY_MS）。边打边报的话，每打一个命令都会闪一次。
//     · 同一条公式里，这一块只长高不变矮，不随每个字上下跳。
import { compile, type Compiled } from "./compile.ts";
import { completions, mathAt, type MathHere } from "./math-at.ts";
import { drawMath, type MathEngine } from "./math-render.ts";

export interface MathPreviewDeps {
  math: MathEngine;
  /** 公式写错了：KaTeX 的说明 → 给人看的一句。 */
  mathError(why: string): string;
  /** 这一块最高能到多少（px）。放不下 = 0，不画。 */
  room(): number;
  /** 露出来了、长高了：现在多高（px）。别让它盖住光标那一行。 */
  onGrown(height: number): void;
}
export interface MathPreview {
  /** 照现在的字和选区对一遍：在公式里就画，不在就收。返回在哪条公式里。编译好的有就给，没有就自己编。 */
  update(text: string, start: number, end: number, ready?: Compiled): MathHere | null;
  /** 收起来，连 DOM 一起。编译过的结果留着：光标只是走出了公式。 */
  hide(): void;
  /** 收起来，记着的原文也忘掉：换页、锁上、离开正文。 */
  forget(): void;
}

const WHY_DELAY_MS = 700;
/** 太宽太高先缩小，最多缩到这个比例，再放不下就滚。 */
const MIN_SCALE = 0.6;

export function createMathPreview(root: HTMLElement, d: MathPreviewDeps): MathPreview {
  let source: string | null = null, compiled: Compiled | null = null;
  let drawn: { from: number; tex: string; display: boolean } | null = null;   // 正显示着（或者等着说错在哪）的是哪一条
  let tallest = 0, whyTimer: ReturnType<typeof setTimeout> | null = null;
  let progress = 1;   // 光标在公式的几分之几：太长要滚的时候跟着它
  const ink = document.createElement("div"), why = document.createElement("div");
  let sheet = document.createElement("div");   // 公式在 ink 里的这一层，宽高就是公式排出来多大（scrollWidth / scrollHeight 不准：KaTeX 里面有伸到外面的空盒子）
  ink.className = "math-preview-ink"; why.className = "md-why";
  root.addEventListener("mousedown", (e) => e.preventDefault());   // 点它不抢正文的焦点

  function hide(): void {
    if (whyTimer) clearTimeout(whyTimer);
    whyTimer = null; drawn = null; tallest = 0;
    root.hidden = true; root.style.minHeight = ""; root.replaceChildren(); ink.replaceChildren(); why.textContent = "";
  }
  /** 露出来（或者内容变了）：定大小，再报一声。 */
  function settle(): void {
    if (!ink.childElementCount && !why.textContent) return;
    const room = d.room();
    if (room <= 0) { root.hidden = true; return; }
    root.hidden = false; root.style.maxHeight = `${room}px`; root.style.minHeight = tallest ? `${Math.min(tallest, room)}px` : "";
    ink.style.fontSize = ""; ink.classList.remove("is-over");
    const fit = Math.min(ink.clientWidth / sheet.offsetWidth, ink.clientHeight / sheet.offsetHeight);
    if (fit < 1) ink.style.fontSize = `${Math.max(MIN_SCALE, Math.floor(fit * 100) / 100)}em`;
    if (sheet.offsetWidth > ink.clientWidth + 1 || sheet.offsetHeight > ink.clientHeight + 1) {
      ink.classList.add("is-over");   // 还放不下：滚，光标写到的地方在中间
      ink.scrollLeft = sheet.offsetWidth * progress - ink.clientWidth / 2; ink.scrollTop = sheet.offsetHeight * progress - ink.clientHeight / 2;
    }
    const height = root.offsetHeight;
    if (height > tallest) { tallest = height; root.style.minHeight = `${height}px`; d.onGrown(height); }
  }
  function draw(here: MathHere): void {
    if (whyTimer) clearTimeout(whyTimer);
    whyTimer = null;
    if (drawn?.from !== here.from) hide();   // 换了一条：上一条的样子、高度都不留
    drawn = { from: here.from, tex: here.tex, display: here.display };
    const fresh = document.createElement("div");
    let wrong = drawMath(d.math, here.tex, here.display, fresh);
    const shown = wrong == null || completions(here.tex).some((whole) => drawMath(d.math, whole, here.display, fresh) == null);
    if (shown && here.open) wrong = null;   // 还没写完：缺的那几样不算错
    if (shown) { ink.replaceChildren(sheet = fresh); ink.classList.remove("is-stale"); }
    if (shown || wrong == null) why.textContent = "";
    if (!root.childElementCount) root.append(ink, why);
    settle();
    if (wrong == null) return;
    const said = d.mathError(wrong);
    whyTimer = setTimeout(() => { whyTimer = null; why.textContent = said; ink.classList.toggle("is-stale", !shown); settle(); }, WHY_DELAY_MS);
  }
  void document.fonts?.addEventListener?.("loadingdone", () => { if (!root.hidden) settle(); });   // 公式的字体晚到一步，宽高会变

  return {
    update: (text, start, end, ready) => {
      if (ready) { compiled = ready; source = text; } else if (text !== source || !compiled) { compiled = compile(text); source = text; }
      const here = mathAt(text, compiled, start, end);
      if (!here) { hide(); return null; }
      progress = here.open ? 1 : Math.min(1, Math.max(0, (end - here.from) / (here.to - here.from)));
      if (drawn && drawn.from === here.from && drawn.tex === here.tex && drawn.display === here.display) settle(); else draw(here);
      return here;
    },
    hide,
    forget: () => { hide(); source = null; compiled = null; },
  };
}
